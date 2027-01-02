const pool = require('../config/db');
const HttpError = require('../middleware/HttpError');
const { send } = require('../middleware/response');
const { text, oneOf } = require('../middleware/validate');
const { findOwned } = require('../middleware/ownership');
const { removePhoto } = require('../config/upload');

const TYPES = ['departemen', 'divisi', 'program_kerja', 'timeline_proker'];
const DEFAULT_COLOR = {
  departemen: '#0E213D',
  divisi: '#541320',
  program_kerja: '#8F6D2E',
  timeline_proker: '#A30B2E',
};

function color(value) {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new HttpError(400, 'Warna harus berformat #RRGGBB');
  }
  return value.toUpperCase();
}

function dateOnly(value, label) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `${label} harus berformat YYYY-MM-DD`);
  }
  const [y, m, d] = value.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new HttpError(400, `${label} tidak valid`);
  }
  return value;
}

function normalizeDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function formatCategory(row) {
  if (!row) return row;
  return {
    ...row,
    start_date: normalizeDate(row.start_date),
    end_date: normalizeDate(row.end_date),
  };
}

function resolveTimelineDates(type, startInput, endInput) {
  if (type !== 'timeline_proker') return { startDate: null, endDate: null };
  const startDate = dateOnly(startInput, 'Tanggal mulai');
  let endDate = dateOnly(endInput, 'Tanggal selesai');
  if (startDate && !endDate) endDate = startDate;
  if (!startDate && endDate) {
    throw new HttpError(400, 'Tanggal mulai wajib diisi jika tanggal selesai diisi');
  }
  if (startDate && endDate && endDate < startDate) {
    throw new HttpError(400, 'Tanggal selesai tidak boleh sebelum tanggal mulai');
  }
  return { startDate, endDate };
}

async function list(req, res) {
  const [rows] = await pool.execute(
    `SELECT * FROM categories
     WHERE user_id = ?
     ORDER BY FIELD(type, 'departemen', 'divisi', 'program_kerja', 'timeline_proker'),
              start_date IS NULL, start_date, name`,
    [req.userId]
  );
  send(res, 200, 'Daftar kategori', rows.map(formatCategory));
}

async function create(req, res) {
  const body = req.body ?? {};
  const name = text(body.name, 'Nama kategori', { max: 100 });
  const type = oneOf(body.type, 'Tipe', TYPES);
  const colorHex = body.color_hex ? color(body.color_hex) : DEFAULT_COLOR[type];
  const { startDate, endDate } = resolveTimelineDates(type, body.start_date, body.end_date);

  const [result] = await pool.execute(
    'INSERT INTO categories (user_id, name, type, color_hex, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)',
    [req.userId, name, type, colorHex, startDate, endDate]
  );
  const created = await findOwned('categories', result.insertId, req.userId);
  send(res, 201, 'Kategori ditambahkan', formatCategory(created));
}

async function update(req, res) {
  const current = await findOwned('categories', req.params.id, req.userId);
  const body = req.body ?? {};
  const name = body.name !== undefined ? text(body.name, 'Nama kategori', { max: 100 }) : current.name;
  const type = body.type !== undefined ? oneOf(body.type, 'Tipe', TYPES) : current.type;
  let colorHex = current.color_hex;
  if (body.color_hex !== undefined) colorHex = color(body.color_hex);
  else if (type !== current.type) colorHex = DEFAULT_COLOR[type];

  // Jika jenis kategori berubah, pastikan tidak melanggar aturan maks. 1 kategori per jenis pada tugas terkait
  if (type !== current.type) {
    const [conflicts] = await pool.execute(
      `SELECT tc1.task_id
       FROM task_categories tc1
       JOIN task_categories tc2 ON tc2.task_id = tc1.task_id AND tc2.category_id <> tc1.category_id
       JOIN categories c2 ON c2.id = tc2.category_id
       WHERE tc1.category_id = ? AND c2.type = ?
       LIMIT 1`,
      [current.id, type]
    );
    if (conflicts.length > 0) {
      throw new HttpError(
        400,
        'Tidak dapat mengubah jenis kategori karena ada tugas yang sudah terhubung ke kategori lain dengan jenis tersebut'
      );
    }
  }

  const startRaw = body.start_date !== undefined ? body.start_date : normalizeDate(current.start_date);
  const endRaw = body.end_date !== undefined ? body.end_date : normalizeDate(current.end_date);
  const { startDate, endDate } = resolveTimelineDates(type, startRaw, endRaw);
  const shouldSyncDeadlines = Boolean(body.sync_task_deadlines) && type === 'timeline_proker' && Boolean(endDate);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(
      'UPDATE categories SET name = ?, type = ?, color_hex = ?, start_date = ?, end_date = ? WHERE id = ? AND user_id = ?',
      [name, type, colorHex, startDate, endDate, current.id, req.userId]
    );

    if (shouldSyncDeadlines) {
      // Sesuaikan tanggal deadline tugas terkait ke tanggal selesai timeline (jam tetap dipertahankan)
      await conn.execute(
        `UPDATE tasks t
         JOIN task_categories tc ON tc.task_id = t.id
         SET t.deadline = CONCAT(?, ' ', TIME_FORMAT(t.deadline, '%H:%i:%s')),
             t.reminder_at = CASE
               WHEN t.reminder_at IS NOT NULL
                AND t.reminder_at > CONCAT(?, ' ', TIME_FORMAT(t.deadline, '%H:%i:%s'))
               THEN NULL
               ELSE t.reminder_at
             END
         WHERE tc.category_id = ? AND t.user_id = ?`,
        [endDate, endDate, current.id, req.userId]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const updated = await findOwned('categories', current.id, req.userId);
  send(res, 200, 'Kategori diperbarui', formatCategory(updated));
}

async function remove(req, res) {
  const category = await findOwned('categories', req.params.id, req.userId);
  const conn = await pool.getConnection();
  const tasksToDelete = [];

  try {
    await conn.beginTransaction();

    // 1. Cari semua tugas milik user yang tertaut ke kategori ini
    const [affectedTasks] = await conn.execute(
      `SELECT DISTINCT t.id, t.photo_name
       FROM tasks t
       LEFT JOIN task_categories tc ON tc.task_id = t.id
       WHERE t.user_id = ? AND (tc.category_id = ? OR t.category_id = ?)`,
      [req.userId, category.id, category.id]
    );

    // 2. Putuskan relasi kategori ini di tabel pivot
    await conn.execute('DELETE FROM task_categories WHERE category_id = ?', [category.id]);

    // 3. Evaluasi tugas terdampak: pertahankan yang masih punya kategori lain, hapus yang sudah 0 kategori
    for (const task of affectedTasks) {
      const [remaining] = await conn.execute(
        `SELECT tc.category_id
         FROM task_categories tc
         JOIN categories c ON c.id = tc.category_id
         WHERE tc.task_id = ?
         ORDER BY FIELD(c.type, 'departemen', 'divisi', 'program_kerja', 'timeline_proker'), c.id
         LIMIT 1`,
        [task.id]
      );

      if (remaining.length > 0) {
        await conn.execute('UPDATE tasks SET category_id = ? WHERE id = ? AND user_id = ?', [
          remaining[0].category_id,
          task.id,
          req.userId,
        ]);
      } else {
        tasksToDelete.push(task);
      }
    }

    // 4. Hapus tugas yang tidak memiliki kategori tersisa
    if (tasksToDelete.length > 0) {
      const placeholders = tasksToDelete.map(() => '?').join(', ');
      await conn.execute(
        `DELETE FROM tasks WHERE user_id = ? AND id IN (${placeholders})`,
        [req.userId, ...tasksToDelete.map((t) => t.id)]
      );
    }

    // 5. Hapus kategori
    await conn.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [category.id, req.userId]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // Hapus file foto fisik setelah transaksi DB sukses
  await Promise.all(tasksToDelete.map((task) => removePhoto(task.photo_name)));

  send(res, 200, 'Kategori dihapus', {
    id: category.id,
    deleted_task_ids: tasksToDelete.map((task) => task.id),
  });
}

module.exports = { list, create, update, remove };

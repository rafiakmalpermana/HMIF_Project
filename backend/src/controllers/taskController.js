const fs = require('fs/promises');
const path = require('path');
const pool = require('../config/db');
const HttpError = require('../middleware/HttpError');
const { send } = require('../middleware/response');
const { text, oneOf, dateTime } = require('../middleware/validate');
const { findOwned } = require('../middleware/ownership');
const { photoPath, removePhoto, isJpegOrPng, MIME_BY_EXT } = require('../config/upload');

const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['todo', 'in_progress', 'done'];
const TYPES = ['departemen', 'divisi', 'program_kerja', 'timeline_proker'];
const TYPE_RANK = {
  departemen: 0,
  divisi: 1,
  program_kerja: 2,
  timeline_proker: 3,
};

const SELECT_TASK = `
  SELECT t.*, c.name AS category_name, c.type AS category_type, c.color_hex AS category_color
  FROM tasks t
  LEFT JOIN categories c ON c.id = t.category_id`;

function normalizeDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function formatCategoryItem(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color_hex: row.color_hex,
    start_date: normalizeDate(row.start_date),
    end_date: normalizeDate(row.end_date),
  };
}

/**
 * Validasi & normalisasi daftar category_ids (atau fallback category_id tunggal):
 * - Wajib minimal 1 kategori valid
 * - Semua kategori wajib ada (404) dan milik user yang sedang login (403)
 * - Maksimal 1 kategori per jenis (departemen, divisi, program_kerja, timeline_proker)
 * - Diurutkan sesuai urutan tetap jenis kategori
 */
async function resolveCategories(rawCategoryIds, rawCategoryId, userId) {
  let rawList;
  if (rawCategoryIds !== undefined) {
    if (!Array.isArray(rawCategoryIds)) {
      throw new HttpError(400, 'category_ids harus berupa array ID kategori');
    }
    rawList = rawCategoryIds;
  } else if (rawCategoryId !== undefined && rawCategoryId !== null && rawCategoryId !== '') {
    rawList = [rawCategoryId];
  } else {
    rawList = [];
  }

  const uniqueIds = [];
  const seenIds = new Set();
  for (const raw of rawList) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID kategori tidak valid');
    }
    if (!seenIds.has(id)) {
      seenIds.add(id);
      uniqueIds.push(id);
    }
  }

  if (uniqueIds.length === 0) {
    throw new HttpError(400, 'Kategori wajib dipilih (minimal 1 kategori)');
  }

  const placeholders = uniqueIds.map(() => '?').join(', ');
  const [rows] = await pool.execute(
    `SELECT id, user_id, name, type, color_hex, start_date, end_date
     FROM categories
     WHERE id IN (${placeholders})`,
    uniqueIds
  );

  const byId = new Map(rows.map((row) => [row.id, row]));
  const resolved = [];
  const seenTypes = new Set();

  for (const id of uniqueIds) {
    const cat = byId.get(id);
    if (!cat) throw new HttpError(404, 'Kategori tidak ditemukan');
    if (cat.user_id !== userId) throw new HttpError(403, 'Anda tidak berhak mengakses kategori ini');
    if (seenTypes.has(cat.type)) {
      throw new HttpError(
        400,
        'Maksimal 1 kategori untuk setiap jenis (Departemen, Divisi, Program Kerja, Timeline Program Kerja)'
      );
    }
    seenTypes.add(cat.type);
    resolved.push(cat);
  }

  resolved.sort((a, b) => (TYPE_RANK[a.type] ?? 99) - (TYPE_RANK[b.type] ?? 99));
  return resolved;
}

/**
 * Menempelkan array categories[] terurut ke setiap task dalam 1 query batch (tanpa N+1).
 */
async function attachCategories(rows) {
  if (!rows || rows.length === 0) return [];

  const taskIds = rows.map((row) => row.id);
  const placeholders = taskIds.map(() => '?').join(', ');
  const [catRows] = await pool.execute(
    `SELECT tc.task_id, c.id, c.name, c.type, c.color_hex, c.start_date, c.end_date
     FROM task_categories tc
     JOIN categories c ON c.id = tc.category_id
     WHERE tc.task_id IN (${placeholders})
     ORDER BY FIELD(c.type, 'departemen', 'divisi', 'program_kerja', 'timeline_proker'), c.id`,
    taskIds
  );

  const map = new Map();
  for (const row of catRows) {
    const list = map.get(row.task_id) ?? [];
    list.push(formatCategoryItem(row));
    map.set(row.task_id, list);
  }

  return rows.map((task) => {
    let categories = map.get(task.id) ?? [];
    if (categories.length === 0 && task.category_id && task.category_name && task.category_type) {
      categories = [
        {
          id: task.category_id,
          name: task.category_name,
          type: task.category_type,
          color_hex: task.category_color || '#0E213D',
          start_date: null,
          end_date: null,
        },
      ];
    }

    const primary = categories[0];
    return {
      ...task,
      category_id: primary ? primary.id : task.category_id,
      category_name: primary ? primary.name : task.category_name,
      category_type: primary ? primary.type : task.category_type,
      category_color: primary ? primary.color_hex : task.category_color,
      categories,
    };
  });
}

async function findDetail(id, userId) {
  const [rows] = await pool.execute(`${SELECT_TASK} WHERE t.id = ? AND t.user_id = ?`, [id, userId]);
  if (!rows[0]) return null;
  const enriched = await attachCategories(rows);
  return enriched[0];
}


/**
 * Menyinkronkan jadwal kalender kategori bertipe timeline_proker ketika deadline tugas dibuat/diubah:
 * - Jika jadwal timeline belum diatur -> isi otomatis dari tanggal deadline tugas
 * - Jika timeline hanya memiliki 1 tugas terkait -> sesuaikan tanggal selesai (atau tanggal tunggal) mengikuti deadline baru
 * - Jika timeline memiliki >1 tugas -> perluas rentang jadwal bila deadline keluar dari [start_date, end_date]
 */
async function syncTimelineCalendarFromTask(conn, taskId, userId, deadlineStr) {
  const deadlineDate = String(deadlineStr).slice(0, 10);
  const [timelineRows] = await conn.execute(
    `SELECT c.id, c.start_date, c.end_date
     FROM task_categories tc
     JOIN categories c ON c.id = tc.category_id
     WHERE tc.task_id = ? AND c.user_id = ? AND c.type = 'timeline_proker'`,
    [taskId, userId]
  );

  for (const tl of timelineRows) {
    const start = normalizeDate(tl.start_date);
    const end = normalizeDate(tl.end_date ?? tl.start_date);
    const [countRows] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM task_categories WHERE category_id = ?',
      [tl.id]
    );
    const linkedCount = Number(countRows[0]?.cnt ?? 1);

    let nextStart = start;
    let nextEnd = end;

    if (!start) {
      nextStart = deadlineDate;
      nextEnd = deadlineDate;
    } else if (linkedCount <= 1) {
      if (start === end || deadlineDate < start) {
        nextStart = deadlineDate;
        nextEnd = deadlineDate;
      } else {
        nextStart = start;
        nextEnd = deadlineDate;
      }
    } else {
      if (deadlineDate < start) nextStart = deadlineDate;
      if (deadlineDate > end) nextEnd = deadlineDate;
    }

    if (nextStart !== start || nextEnd !== end) {
      await conn.execute(
        'UPDATE categories SET start_date = ?, end_date = ? WHERE id = ? AND user_id = ?',
        [nextStart, nextEnd, tl.id, userId]
      );
    }
  }
}

function assertReminder(reminderAt, deadline) {
  if (reminderAt && reminderAt > deadline) throw new HttpError(400, 'Waktu pengingat harus sebelum deadline');
}

async function list(req, res) {
  const { type, status, category_id: categoryId, search } = req.query;
  const where = ['t.user_id = ?'];
  const params = [req.userId];

  if (type) {
    const validType = oneOf(type, 'type', TYPES);
    where.push(
      `EXISTS (
        SELECT 1 FROM task_categories tc
        JOIN categories cf ON cf.id = tc.category_id
        WHERE tc.task_id = t.id AND cf.type = ?
      )`
    );
    params.push(validType);
  }

  if (status) {
    where.push('t.status = ?');
    params.push(oneOf(status, 'status', STATUSES));
  }

  if (categoryId) {
    const category = await findOwned('categories', categoryId, req.userId);
    where.push(
      `EXISTS (
        SELECT 1 FROM task_categories tc
        WHERE tc.task_id = t.id AND tc.category_id = ?
      )`
    );
    params.push(category.id);
  }

  const keyword = text(search, 'search', { max: 150, required: false });
  if (keyword) {
    const pattern = `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(
      `(
        t.title LIKE ? ESCAPE '\\\\'
        OR COALESCE(t.description, '') LIKE ? ESCAPE '\\\\'
        OR EXISTS (
          SELECT 1 FROM task_categories tc
          JOIN categories cs ON cs.id = tc.category_id
          WHERE tc.task_id = t.id AND cs.name LIKE ? ESCAPE '\\\\'
        )
      )`
    );
    params.push(pattern, pattern, pattern);
  }

  const [rows] = await pool.execute(
    `${SELECT_TASK} WHERE ${where.join(' AND ')} ORDER BY t.status = 'done', t.deadline, t.id`,
    params
  );
  send(res, 200, 'Daftar tugas', await attachCategories(rows));
}

async function detail(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  send(res, 200, 'Detail tugas', await findDetail(task.id, req.userId));
}

async function create(req, res) {
  const body = req.body ?? {};
  const title = text(body.title, 'Judul', { max: 150 });
  const selectedCategories = await resolveCategories(body.category_ids, body.category_id, req.userId);
  const description = text(body.description, 'Deskripsi', { max: 5000, required: false });
  const deadline = dateTime(body.deadline, 'Deadline');
  const priority = oneOf(body.priority ?? 'medium', 'Prioritas', PRIORITIES);
  const status = oneOf(body.status ?? 'todo', 'Status', STATUSES);
  let reminderAt = body.reminder_at ? dateTime(body.reminder_at, 'Pengingat') : null;
  assertReminder(reminderAt, deadline);
  if (status === 'done') reminderAt = null;

  const conn = await pool.getConnection();
  let taskId;
  try {
    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO tasks (user_id, category_id, title, description, deadline, priority, status, reminder_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.userId, selectedCategories[0].id, title, description, deadline, priority, status, reminderAt]
    );
    taskId = result.insertId;

    const valuePlaceholders = selectedCategories.map(() => '(?, ?)').join(', ');
    const pivotParams = selectedCategories.flatMap((cat) => [taskId, cat.id]);
    await conn.execute(
      `INSERT INTO task_categories (task_id, category_id) VALUES ${valuePlaceholders}`,
      pivotParams
    );

    await syncTimelineCalendarFromTask(conn, taskId, req.userId, deadline);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  send(res, 201, 'Tugas ditambahkan', await findDetail(taskId, req.userId));
}

async function update(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  const body = req.body ?? {};
  const has = (key) => body[key] !== undefined;

  const wantsCategoryUpdate = has('category_ids') || has('category_id');
  const selectedCategories = wantsCategoryUpdate
    ? await resolveCategories(body.category_ids, body.category_id, req.userId)
    : null;

  const next = {
    category_id: selectedCategories ? selectedCategories[0].id : task.category_id,
    title: has('title') ? text(body.title, 'Judul', { max: 150 }) : task.title,
    description: has('description')
      ? text(body.description, 'Deskripsi', { max: 5000, required: false })
      : task.description,
    deadline: has('deadline') ? dateTime(body.deadline, 'Deadline') : task.deadline,
    priority: has('priority') ? oneOf(body.priority, 'Prioritas', PRIORITIES) : task.priority,
    status: has('status') ? oneOf(body.status, 'Status', STATUSES) : task.status,
    reminder_at: task.reminder_at,
  };
  if (has('reminder_at')) next.reminder_at = body.reminder_at ? dateTime(body.reminder_at, 'Pengingat') : null;

  if (has('reminder_at')) assertReminder(next.reminder_at, next.deadline);
  else if (next.reminder_at && next.reminder_at > next.deadline) next.reminder_at = null;
  if (next.status === 'done') next.reminder_at = null;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(
      `UPDATE tasks SET category_id = ?, title = ?, description = ?, deadline = ?, priority = ?, status = ?, reminder_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        next.category_id,
        next.title,
        next.description,
        next.deadline,
        next.priority,
        next.status,
        next.reminder_at,
        task.id,
        req.userId,
      ]
    );

    if (selectedCategories) {
      await conn.execute('DELETE FROM task_categories WHERE task_id = ?', [task.id]);
      const valuePlaceholders = selectedCategories.map(() => '(?, ?)').join(', ');
      const pivotParams = selectedCategories.flatMap((cat) => [task.id, cat.id]);
      await conn.execute(
        `INSERT INTO task_categories (task_id, category_id) VALUES ${valuePlaceholders}`,
        pivotParams
      );
    }

    if (has('deadline') || selectedCategories) {
      await syncTimelineCalendarFromTask(conn, task.id, req.userId, next.deadline);
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  send(res, 200, 'Tugas diperbarui', await findDetail(task.id, req.userId));
}

async function remove(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  await pool.execute('DELETE FROM tasks WHERE id = ? AND user_id = ?', [task.id, req.userId]);
  await removePhoto(task.photo_name);
  send(res, 200, 'Tugas dihapus', { id: task.id });
}

async function loadOwnedTask(req, res, next) {
  req.task = await findOwned('tasks', req.params.id, req.userId);
  next();
}

async function uploadPhoto(req, res) {
  if (!req.file) throw new HttpError(400, 'Pilih file foto pada field "photo"');
  try {
    if (!(await isJpegOrPng(req.file.path))) throw new HttpError(400, 'Isi file bukan gambar JPG/PNG');
    const [result] = await pool.execute('UPDATE tasks SET photo_name = ? WHERE id = ? AND user_id = ?', [
      req.file.filename,
      req.task.id,
      req.userId,
    ]);
    if (!result.affectedRows) throw new HttpError(404, 'Tugas tidak ditemukan');
  } catch (err) {
    await removePhoto(req.file.filename);
    throw err;
  }
  await removePhoto(req.task.photo_name);
  send(res, 200, 'Foto diunggah', await findDetail(req.task.id, req.userId));
}

async function getPhoto(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  if (!task.photo_name) throw new HttpError(404, 'Tugas ini tidak memiliki foto');
  const file = photoPath(task.photo_name);
  try {
    await fs.access(file);
  } catch {
    throw new HttpError(404, 'File foto tidak ditemukan di server');
  }
  res.type(MIME_BY_EXT[path.extname(file).toLowerCase()] || 'application/octet-stream');
  res.set('Cache-Control', 'private, no-cache');
  res.sendFile(path.basename(file), { root: path.dirname(file) });
}

module.exports = { list, detail, create, update, remove, loadOwnedTask, uploadPhoto, getPhoto };

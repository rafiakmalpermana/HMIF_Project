const pool = require('../config/db');
const HttpError = require('../middleware/HttpError');
const { send } = require('../middleware/response');
const { text, oneOf } = require('../middleware/validate');
const { findOwned } = require('../middleware/ownership');
const { removePhoto } = require('../config/upload');

const TYPES = ['departemen', 'divisi', 'program_kerja', 'timeline_proker'];
const DEFAULT_COLOR = {
  departemen: '#2B6CB0',
  divisi: '#0D9488',
  program_kerja: '#6B46C1',
  timeline_proker: '#D97706',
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

  const startRaw = body.start_date !== undefined ? body.start_date : normalizeDate(current.start_date);
  const endRaw = body.end_date !== undefined ? body.end_date : normalizeDate(current.end_date);
  const { startDate, endDate } = resolveTimelineDates(type, startRaw, endRaw);

  await pool.execute(
    'UPDATE categories SET name = ?, type = ?, color_hex = ?, start_date = ?, end_date = ? WHERE id = ? AND user_id = ?',
    [name, type, colorHex, startDate, endDate, current.id, req.userId]
  );
  const updated = await findOwned('categories', current.id, req.userId);
  send(res, 200, 'Kategori diperbarui', formatCategory(updated));
}

async function remove(req, res) {
  const category = await findOwned('categories', req.params.id, req.userId);
  const [tasks] = await pool.execute('SELECT id, photo_name FROM tasks WHERE category_id = ? AND user_id = ?', [
    category.id,
    req.userId,
  ]);
  await pool.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [category.id, req.userId]);
  await Promise.all(tasks.map((task) => removePhoto(task.photo_name)));
  send(res, 200, 'Kategori dihapus', { id: category.id, deleted_task_ids: tasks.map((task) => task.id) });
}

module.exports = { list, create, update, remove };
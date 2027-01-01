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

const SELECT_TASK = `
  SELECT t.*, c.name AS category_name, c.type AS category_type, c.color_hex AS category_color
  FROM tasks t
  JOIN categories c ON c.id = t.category_id`;

async function findDetail(id, userId) {
  const [rows] = await pool.execute(`${SELECT_TASK} WHERE t.id = ? AND t.user_id = ?`, [id, userId]);
  return rows[0];
}

function assertReminder(reminderAt, deadline) {
  if (reminderAt && reminderAt > deadline) throw new HttpError(400, 'Waktu pengingat harus sebelum deadline');
}

async function list(req, res) {
  const { type, status, category_id: categoryId, search } = req.query;
  const where = ['t.user_id = ?'];
  const params = [req.userId];

  if (type) {
    where.push('c.type = ?');
    params.push(oneOf(type, 'type', TYPES));
  }
  if (status) {
    where.push('t.status = ?');
    params.push(oneOf(status, 'status', STATUSES));
  }
  if (categoryId) {
    const category = await findOwned('categories', categoryId, req.userId);
    where.push('t.category_id = ?');
    params.push(category.id);
  }
  const keyword = text(search, 'search', { max: 150, required: false });
  if (keyword) {
    where.push('t.title LIKE ?');
    params.push(`%${keyword.replace(/[\\%_]/g, '\\$&')}%`);
  }

  const [rows] = await pool.execute(
    `${SELECT_TASK} WHERE ${where.join(' AND ')} ORDER BY t.status = 'done', t.deadline, t.id`,
    params
  );
  send(res, 200, 'Daftar tugas', rows);
}

async function detail(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  send(res, 200, 'Detail tugas', await findDetail(task.id, req.userId));
}

async function create(req, res) {
  const body = req.body ?? {};
  const title = text(body.title, 'Judul', { max: 150 });
  if (!body.category_id) throw new HttpError(400, 'Kategori wajib dipilih');
  const category = await findOwned('categories', body.category_id, req.userId);
  const description = text(body.description, 'Deskripsi', { max: 5000, required: false });
  const deadline = dateTime(body.deadline, 'Deadline');
  const priority = oneOf(body.priority ?? 'medium', 'Prioritas', PRIORITIES);
  const status = oneOf(body.status ?? 'todo', 'Status', STATUSES);
  let reminderAt = body.reminder_at ? dateTime(body.reminder_at, 'Pengingat') : null;
  assertReminder(reminderAt, deadline);
  if (status === 'done') reminderAt = null;

  const [result] = await pool.execute(
    `INSERT INTO tasks (user_id, category_id, title, description, deadline, priority, status, reminder_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.userId, category.id, title, description, deadline, priority, status, reminderAt]
  );
  send(res, 201, 'Tugas ditambahkan', await findDetail(result.insertId, req.userId));
}

async function update(req, res) {
  const task = await findOwned('tasks', req.params.id, req.userId);
  const body = req.body ?? {};
  const has = (key) => body[key] !== undefined;

  const next = {
    category_id: has('category_id')
      ? (await findOwned('categories', body.category_id, req.userId)).id
      : task.category_id,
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

  await pool.execute(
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
const pool = require('../config/db');
const HttpError = require('./HttpError');

const TABLES = { tasks: 'Tugas', categories: 'Kategori' };

// 404 jika data tidak ada, 403 jika ada tetapi milik akun lain.
async function findOwned(table, rawId, userId) {
  const label = TABLES[table];
  if (!label) throw new Error(`Tabel tidak dikenal: ${table}`);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, `ID ${label.toLowerCase()} tidak valid`);

  const [rows] = await pool.execute(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (!rows[0]) throw new HttpError(404, `${label} tidak ditemukan`);
  if (rows[0].user_id !== userId) throw new HttpError(403, `Anda tidak berhak mengakses ${label.toLowerCase()} ini`);
  return rows[0];
}

module.exports = { findOwned };

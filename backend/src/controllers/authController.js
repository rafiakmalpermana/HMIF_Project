const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const env = require('../config/env');
const HttpError = require('../middleware/HttpError');
const { send } = require('../middleware/response');
const { text } = require('../middleware/validate');

const PROFILE = 'id, name, nim, email, created_at, updated_at';

async function findProfile(id) {
  const [rows] = await pool.execute(`SELECT ${PROFILE} FROM users WHERE id = ?`, [id]);
  return rows[0];
}

const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });

async function register(req, res) {
  const body = req.body ?? {};
  const name = text(body.name, 'Nama', { max: 100 });
  const nim = text(body.nim, 'NIM', { max: 20, required: false });
  const email = text(body.email, 'Email', { max: 100 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Format email tidak valid');
  const { password } = body;
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password minimal 6 karakter');
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, 'Password maksimal 72 byte');

  const hash = await bcrypt.hash(password, 10);
  let result;
  try {
    [result] = await pool.execute(
      'INSERT INTO users (name, nim, email, password_hash) VALUES (?, ?, ?, ?)',
      [name, nim, email, hash]
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email sudah terdaftar');
    throw err;
  }
  send(res, 201, 'Registrasi berhasil', { user: await findProfile(result.insertId) });
}

async function login(req, res) {
  const body = req.body ?? {};
  const email = text(body.email, 'Email', { max: 100 }).toLowerCase();
  if (typeof body.password !== 'string' || !body.password) throw new HttpError(400, 'Password wajib diisi');

  const [rows] = await pool.execute('SELECT id, password_hash FROM users WHERE email = ?', [email]);
  const valid = rows[0] && (await bcrypt.compare(body.password, rows[0].password_hash));
  if (!valid) throw new HttpError(401, 'Email atau password salah');

  send(res, 200, 'Login berhasil', { token: signToken(rows[0].id), user: await findProfile(rows[0].id) });
}

async function me(req, res) {
  const user = await findProfile(req.userId);
  if (!user) throw new HttpError(401, 'Akun tidak ditemukan');
  send(res, 200, 'Profil pengguna', { user });
}

module.exports = { register, login, me };

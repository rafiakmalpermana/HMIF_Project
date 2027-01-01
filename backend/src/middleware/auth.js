const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('./HttpError');

module.exports = function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Token tidak ditemukan');
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    req.userId = Number(payload.sub);
  } catch {
    throw new HttpError(401, 'Sesi tidak valid atau sudah berakhir');
  }
  next();
};

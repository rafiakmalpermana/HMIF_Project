const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('./HttpError');

module.exports = function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Token tidak ditemukan');
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new HttpError(401, 'Sesi tidak valid atau sudah berakhir');
    }
    req.userId = userId;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, 'Sesi tidak valid atau sudah berakhir');
  }
  next();
};

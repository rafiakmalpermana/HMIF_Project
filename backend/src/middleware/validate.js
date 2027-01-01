const HttpError = require('./HttpError');

function text(value, field, { max, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} wajib diisi`);
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} harus berupa teks`);
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new HttpError(400, `${field} wajib diisi`);
    return null;
  }
  if (max && trimmed.length > max) throw new HttpError(400, `${field} maksimal ${max} karakter`);
  return trimmed;
}

function oneOf(value, field, allowed) {
  if (!allowed.includes(value)) throw new HttpError(400, `${field} harus salah satu dari: ${allowed.join(', ')}`);
  return value;
}

function dateTime(value, field) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) throw new HttpError(400, `${field} harus berformat YYYY-MM-DD HH:mm:ss`);
  const [, y, mo, d, h, mi, s = '00'] = match;
  const date = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  const normalized = `${y}-${mo}-${d} ${h}:${mi}:${s}`;
  if (+y < 2000 || date.toISOString().slice(0, 19).replace('T', ' ') !== normalized) {
    throw new HttpError(400, `${field} bukan tanggal yang valid`);
  }
  return normalized;
}

module.exports = { text, oneOf, dateTime };

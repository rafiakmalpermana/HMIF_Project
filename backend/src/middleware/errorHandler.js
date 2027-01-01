const multer = require('multer');
const { send } = require('./response');

function notFound(req, res) {
  send(res, 404, 'Endpoint tidak ditemukan');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return send(res, 413, 'Ukuran foto maksimal 5 MB');
    return send(res, 400, 'Upload tidak valid. Kirim satu file pada field "photo"');
  }
  if (err.type === 'entity.parse.failed') return send(res, 400, 'Format JSON tidak valid');
  if (err.status && err.status < 500) return send(res, err.status, err.message);
  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return send(res, 503, 'Database tidak dapat dihubungi. Pastikan MySQL Laragon aktif');
  }
  console.error(err);
  return send(res, 500, 'Terjadi kesalahan pada server');
}

module.exports = { notFound, errorHandler };

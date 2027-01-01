const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
const multer = require('multer');
const HttpError = require('../middleware/HttpError');

const TASK_UPLOAD_DIR = path.join(__dirname, '../../uploads/tasks');
const MAX_SIZE = 5 * 1024 * 1024;
const MIME_BY_EXT = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdir(TASK_UPLOAD_DIR, { recursive: true }).then(() => cb(null, TASK_UPLOAD_DIR), cb);
  },
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const uploadTaskPhoto = multer({
  storage,
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!MIME_BY_EXT[ext] || !['image/jpeg', 'image/png'].includes(file.mimetype)) {
      return cb(new HttpError(400, 'Foto hanya boleh berformat .jpg, .jpeg, atau .png'));
    }
    cb(null, true);
  },
}).single('photo');

const photoPath = (name) => path.join(TASK_UPLOAD_DIR, path.basename(name));

async function removePhoto(name) {
  if (!name) return;
  try {
    await fs.unlink(photoPath(name));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal menghapus foto:', err.message);
  }
}

// Ekstensi dan MIME bisa dipalsukan, jadi isi file juga diperiksa.
async function isJpegOrPng(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const head = Buffer.alloc(8);
    await handle.read(head, 0, 8, 0);
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const png = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    return jpeg || png;
  } finally {
    await handle.close();
  }
}

module.exports = { uploadTaskPhoto, photoPath, removePhoto, isJpegOrPng, MIME_BY_EXT };

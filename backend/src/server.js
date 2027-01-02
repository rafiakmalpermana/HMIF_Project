const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const pool = require('./config/db');
const { ensureSchema } = require('./config/initDb');
const { send } = require('./middleware/response');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
    await ensureSchema();
    send(res, 200, 'Server dan database aktif', { server: 'ok', database: 'ok' });
  } catch (err) {
    console.error('Health check:', err.message);
    res.status(503).json({
      success: false,
      message: 'Database tidak siap. Pastikan MySQL aktif dan schema.sql sudah diimpor',
      data: { server: 'ok', database: 'error' },
    });
  }
});

const requireSchema = async (req, res, next) => {
  await ensureSchema();
  next();
};

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/categories', requireSchema, require('./routes/categoryRoutes'));
app.use('/api/tasks', requireSchema, require('./routes/taskRoutes'));
app.use(notFound);
app.use(errorHandler);

app.listen(env.port, '0.0.0.0', (err) => {
  if (err) {
    console.error('Server gagal dijalankan:', err.message);
    process.exit(1);
  }
  console.log(`PlanHim API berjalan di http://localhost:${env.port}/api`);
  ensureSchema().catch((schemaErr) => {
    console.warn('Inisialisasi tabel multi-kategori tertunda:', schemaErr.message);
  });
});

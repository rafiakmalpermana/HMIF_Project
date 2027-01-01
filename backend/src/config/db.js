const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  ...env.db,
  waitForConnections: true,
  connectionLimit: 10,
  // DATETIME dikirim apa adanya ('YYYY-MM-DD HH:mm:ss') supaya jam deadline
  // tidak bergeser karena konversi zona waktu.
  dateStrings: true,
  charset: 'utf8mb4',
});

module.exports = pool;

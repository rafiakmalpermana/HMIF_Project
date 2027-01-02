const pool = require('./db');

let schemaReady = false;
let pendingPromise = null;

async function runSchemaCheck() {
  const conn = await pool.getConnection();
  try {
    // 1. Pastikan kolom start_date dan end_date tersedia di tabel categories
    const [cols] = await conn.query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'categories'
         AND COLUMN_NAME IN ('start_date', 'end_date')`
    );
    const colNames = new Set(cols.map((row) => row.COLUMN_NAME));
    if (!colNames.has('start_date')) {
      await conn.query('ALTER TABLE categories ADD COLUMN start_date DATE NULL AFTER color_hex');
    }
    if (!colNames.has('end_date')) {
      await conn.query('ALTER TABLE categories ADD COLUMN end_date DATE NULL AFTER start_date');
    }

    // 2. Buat tabel pivot task_categories jika belum ada
    await conn.query(
      `CREATE TABLE IF NOT EXISTS task_categories (
        task_id     INT UNSIGNED NOT NULL,
        category_id INT UNSIGNED NOT NULL,
        PRIMARY KEY (task_id, category_id),
        INDEX idx_task_categories_category_id (category_id),
        CONSTRAINT fk_task_categories_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
        CONSTRAINT fk_task_categories_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      ) ENGINE=InnoDB`
    );

    // 3. Salin relasi lama dari tasks.category_id (idempoten)
    await conn.query(
      `INSERT IGNORE INTO task_categories (task_id, category_id)
       SELECT id, category_id FROM tasks WHERE category_id IS NOT NULL`
    );

    // 4. Pastikan FK tasks.category_id memakai ON DELETE SET NULL
    const [fkRows] = await conn.query(
      `SELECT kcu.CONSTRAINT_NAME AS constraint_name, rc.DELETE_RULE AS delete_rule
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
       JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
         ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
        AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
        AND rc.TABLE_NAME = kcu.TABLE_NAME
       WHERE kcu.TABLE_SCHEMA = DATABASE()
         AND kcu.TABLE_NAME = 'tasks'
         AND kcu.COLUMN_NAME = 'category_id'
         AND kcu.REFERENCED_TABLE_NAME = 'categories'`
    );

    const needsFkUpdate = fkRows.some((row) => row.delete_rule !== 'SET NULL');
    if (needsFkUpdate) {
      for (const row of fkRows) {
        const safeName = String(row.constraint_name).replace(/`/g, '');
        await conn.query(`ALTER TABLE tasks DROP FOREIGN KEY \`${safeName}\``);
      }
      await conn.query('ALTER TABLE tasks MODIFY COLUMN category_id INT UNSIGNED NULL');
      await conn.query(
        'ALTER TABLE tasks ADD CONSTRAINT fk_tasks_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL'
      );
    }

    schemaReady = true;
  } finally {
    conn.release();
  }
}

async function ensureSchema() {
  if (schemaReady) return;
  if (!pendingPromise) {
    pendingPromise = runSchemaCheck().finally(() => {
      pendingPromise = null;
    });
  }
  return pendingPromise;
}

module.exports = { ensureSchema };

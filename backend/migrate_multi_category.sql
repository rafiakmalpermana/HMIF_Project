-- Migrasi idempoten PlanHim: Relasi Multi-Kategori (task_categories)
-- Aman dijalankan berulang kali pada database db_planhim yang sudah berisi data.
USE db_planhim;

-- 1. Pastikan kolom start_date dan end_date ada pada tabel categories
SET @has_start_date := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'categories'
    AND COLUMN_NAME = 'start_date'
);
SET @sql_add_start := IF(
  @has_start_date = 0,
  'ALTER TABLE categories ADD COLUMN start_date DATE NULL AFTER color_hex',
  'SELECT 1'
);
PREPARE stmt FROM @sql_add_start;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_end_date := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'categories'
    AND COLUMN_NAME = 'end_date'
);
SET @sql_add_end := IF(
  @has_end_date = 0,
  'ALTER TABLE categories ADD COLUMN end_date DATE NULL AFTER start_date',
  'SELECT 1'
);
PREPARE stmt FROM @sql_add_end;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Buat tabel pivot task_categories (tipe INT UNSIGNED selaras dengan tasks.id & categories.id)
CREATE TABLE IF NOT EXISTS task_categories (
  task_id     INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (task_id, category_id),
  INDEX idx_task_categories_category_id (category_id),
  CONSTRAINT fk_task_categories_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_categories_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Salin seluruh relasi kategori lama dari tasks.category_id tanpa duplikasi
INSERT IGNORE INTO task_categories (task_id, category_id)
SELECT id, category_id
FROM tasks
WHERE category_id IS NOT NULL;

-- 4. Ubah FK tasks.category_id menjadi ON DELETE SET NULL agar penghapusan 1 kategori
--    tidak ikut menghapus tugas yang masih terhubung ke kategori lain
SET @old_fk := (
  SELECT kcu.CONSTRAINT_NAME
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
  JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
    ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
   AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
   AND rc.TABLE_NAME = kcu.TABLE_NAME
  WHERE kcu.TABLE_SCHEMA = DATABASE()
    AND kcu.TABLE_NAME = 'tasks'
    AND kcu.COLUMN_NAME = 'category_id'
    AND kcu.REFERENCED_TABLE_NAME = 'categories'
    AND rc.DELETE_RULE <> 'SET NULL'
  LIMIT 1
);
SET @sql_drop_fk := IF(
  @old_fk IS NOT NULL,
  CONCAT('ALTER TABLE tasks DROP FOREIGN KEY `', @old_fk, '`'),
  'SELECT 1'
);
PREPARE stmt FROM @sql_drop_fk;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE tasks MODIFY COLUMN category_id INT UNSIGNED NULL;

SET @has_set_null_fk := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
  WHERE kcu.TABLE_SCHEMA = DATABASE()
    AND kcu.TABLE_NAME = 'tasks'
    AND kcu.COLUMN_NAME = 'category_id'
    AND kcu.REFERENCED_TABLE_NAME = 'categories'
);
SET @sql_add_fk := IF(
  @has_set_null_fk = 0,
  'ALTER TABLE tasks ADD CONSTRAINT fk_tasks_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql_add_fk;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

// 确保数据目录存在
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 确保文件存储目录存在
const filesDir = path.join(dataDir, 'files');
if (!fs.existsSync(filesDir)) {
  fs.mkdirSync(filesDir, { recursive: true });
}

// 初始化数据库
const db = new Database(path.join(dataDir, 'files.db'));

// 创建文件元数据表
db.exec(`
  CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL UNIQUE,
    file_size INTEGER NOT NULL,
    content_type TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 0,
    upload_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_modified DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    temporary_token TEXT,
    token_expiry DATETIME,
    token_used INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_files_file_path ON files(file_path);
  CREATE INDEX IF NOT EXISTS idx_files_temporary_token ON files(temporary_token);
`);

export { db, filesDir };
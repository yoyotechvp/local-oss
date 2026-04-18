import fs from 'fs';
import path from 'path';
import { db, filesDir } from './db';

interface FileMetadata {
  id: number;
  file_name: string;
  file_path: string;
  file_size: number;
  content_type: string;
  is_public: number;
  upload_date: string;
  last_modified: string;
  temporary_token?: string;
  token_expiry?: string;
}

interface UploadFileOptions {
  fileName: string;
  content: Buffer;
  contentType: string;
  isPublic: boolean;
}

interface UploadChunkOptions {
  fileName: string;
  chunkIndex: number;
  totalChunks: number;
  chunk: Buffer;
  contentType: string;
  isPublic: boolean;
}

class FileService {
  // 上传文件
  async uploadFile(options: UploadFileOptions): Promise<FileMetadata> {
    const { fileName, content, contentType, isPublic } = options;
    const filePath = this.generateUniqueFilePath(fileName);
    const fullPath = path.join(filesDir, filePath);

    // 确保目录存在
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 写入文件
    fs.writeFileSync(fullPath, content);

    // 保存文件元数据
    const insert = db.prepare(`
      INSERT INTO files (file_name, file_path, file_size, content_type, is_public)
      VALUES (?, ?, ?, ?, ?)
    `);

    const info = insert.run(fileName, filePath, content.length, contentType, isPublic ? 1 : 0);

    // 获取插入的文件信息
    const getFile = db.prepare('SELECT * FROM files WHERE id = ?');
    return getFile.get(info.lastInsertRowid) as FileMetadata;
  }

  // 分片上传
  async uploadChunk(options: UploadChunkOptions): Promise<{ status: string; file?: FileMetadata }> {
    try {
      const { fileName, chunkIndex, totalChunks, chunk, contentType, isPublic } = options;
      
      // 确保临时目录存在
      const tempDir = path.join(filesDir, 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      // 保存分片
      const chunkFilePath = path.join(tempDir, `${fileName}.chunk${chunkIndex}`);
      fs.writeFileSync(chunkFilePath, chunk);

      // 检查是否所有分片都已上传
      let allChunksUploaded = true;
      for (let i = 0; i < totalChunks; i++) {
        const checkPath = path.join(tempDir, `${fileName}.chunk${i}`);
        if (!fs.existsSync(checkPath)) {
          allChunksUploaded = false;
          break;
        }
      }

      if (allChunksUploaded) {
        // 合并分片
        const finalFilePath = this.generateUniqueFilePath(fileName);
        const fullPath = path.join(filesDir, finalFilePath);

        // 确保目录存在
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }

        // 合并文件（使用同步方法，确保文件写入完成）
        let mergedContent = Buffer.alloc(0);
        for (let i = 0; i < totalChunks; i++) {
          const chunkPath = path.join(tempDir, `${fileName}.chunk${i}`);
          const chunkContent = fs.readFileSync(chunkPath);
          mergedContent = Buffer.concat([mergedContent, chunkContent]);
          // 删除临时分片
          fs.unlinkSync(chunkPath);
        }

        // 写入合并后的文件
        fs.writeFileSync(fullPath, mergedContent);

        // 保存文件元数据
        const insert = db.prepare(`
          INSERT INTO files (file_name, file_path, file_size, content_type, is_public)
          VALUES (?, ?, ?, ?, ?)
        `);

        const info = insert.run(fileName, finalFilePath, mergedContent.length, contentType, isPublic ? 1 : 0);

        // 获取插入的文件信息
        const getFile = db.prepare('SELECT * FROM files WHERE id = ?');
        const file = getFile.get(info.lastInsertRowid) as FileMetadata;

        return { status: 'completed', file };
      }

      return { status: 'chunk_uploaded' };
    } catch (error) {
      console.error('Error in uploadChunk:', error);
      throw error;
    }
  }

  // 检查所有分片是否已上传
  private checkAllChunksUploaded(fileName: string, totalChunks: number, tempDir: string): boolean {
    try {
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = path.join(tempDir, `${fileName}.chunk${i}`);
        if (!fs.existsSync(chunkPath)) {
          return false;
        }
      }
      return true;
    } catch (error) {
      console.error('Error checking chunks:', error);
      return false;
    }
  }

  // 生成唯一文件路径
  private generateUniqueFilePath(fileName: string): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    const ext = path.extname(fileName);
    const baseName = path.basename(fileName, ext);
    return `${timestamp}_${random}_${baseName}${ext}`;
  }

  // 获取文件列表
  getFileList(): FileMetadata[] {
    const getFiles = db.prepare('SELECT * FROM files ORDER BY upload_date DESC');
    return getFiles.all() as FileMetadata[];
  }

  // 获取文件详情
  getFileById(id: number): FileMetadata | null {
    const getFile = db.prepare('SELECT * FROM files WHERE id = ?');
    return getFile.get(id) as FileMetadata | null;
  }

  // 获取文件详情通过路径
  getFileByPath(filePath: string): FileMetadata | null {
    const getFile = db.prepare('SELECT * FROM files WHERE file_path = ?');
    return getFile.get(filePath) as FileMetadata | null;
  }

  // 通过临时令牌获取文件
  getFileByToken(token: string): FileMetadata | null {
    // 首先获取未使用的临时链接
    const getFile = db.prepare('SELECT * FROM files WHERE temporary_token = ? AND token_expiry > ? AND token_used = 0');
    const file = getFile.get(token, new Date().toISOString()) as FileMetadata | null;

    if (file) {
      // 标记为已使用
      const update = db.prepare('UPDATE files SET token_used = 1 WHERE id = ?');
      update.run(file.id);
    }

    return file;
  }

  // 生成临时链接
  generateTemporaryLink(fileId: number, expiresIn: number = 3600): string | null {
    const getFile = db.prepare('SELECT * FROM files WHERE id = ?');
    const file = getFile.get(fileId) as FileMetadata | null;

    if (!file) {
      return null;
    }

    const token = this.generateToken();
    const expiry = new Date(Date.now() + expiresIn * 1000).toISOString();

    const update = db.prepare(`
      UPDATE files SET temporary_token = ?, token_expiry = ?, token_used = 0 WHERE id = ?
    `);
    update.run(token, expiry, fileId);

    return `/api/files/temp/${token}`;
  }

  // 生成令牌
  private generateToken(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  // 删除文件
  deleteFile(id: number): boolean {
    const getFile = db.prepare('SELECT file_path FROM files WHERE id = ?');
    const file = getFile.get(id) as { file_path: string } | null;

    if (!file) {
      return false;
    }

    // 删除物理文件
    const fullPath = path.join(filesDir, file.file_path);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    // 删除数据库记录
    const del = db.prepare('DELETE FROM files WHERE id = ?');
    const result = del.run(id);

    return result.changes > 0;
  }

  // 获取文件内容
  getFileContent(filePath: string): Buffer | null {
    const fullPath = path.join(filesDir, filePath);
    if (fs.existsSync(fullPath)) {
      return fs.readFileSync(fullPath);
    }
    return null;
  }
}

export const fileService = new FileService();
export type { FileMetadata };
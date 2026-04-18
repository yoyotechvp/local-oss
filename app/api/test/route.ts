import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { db, filesDir } from '@/lib/db';

export async function GET() {
  try {
    // 测试数据库连接
    const test = db.prepare('SELECT 1 as test');
    const result = test.get();
    
    // 测试文件系统
    const tempDir = path.join(filesDir, 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    // 测试写入文件
    const testFile = path.join(tempDir, 'test.txt');
    fs.writeFileSync(testFile, 'test content');
    const fileContent = fs.readFileSync(testFile, 'utf8');
    fs.unlinkSync(testFile);
    
    return NextResponse.json({
      success: true,
      database: result,
      fileSystem: {
        filesDir,
        tempDirExists: fs.existsSync(tempDir),
        testFileContent: fileContent
      }
    });
  } catch (error) {
    console.error('Test error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
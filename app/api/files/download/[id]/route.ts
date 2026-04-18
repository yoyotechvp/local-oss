import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = parseInt((await params).id);
    const file = fileService.getFileById(id);
    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // 检查文件是否为公共文件
    if (file.is_public === 0) {
      return NextResponse.json({ error: 'File is private' }, { status: 403 });
    }

    const content = fileService.getFileContent(file.file_path);
    if (!content) {
      return NextResponse.json({ error: 'File content not found' }, { status: 404 });
    }

    return new NextResponse(content, {
      headers: {
        'Content-Type': file.content_type,
        'Content-Disposition': `attachment; filename="${file.file_name}"`,
        'Content-Length': file.file_size.toString(),
      },
    });
  } catch (error) {
    console.error('Error downloading file:', error);
    return NextResponse.json({ error: 'Failed to download file' }, { status: 500 });
  }
}
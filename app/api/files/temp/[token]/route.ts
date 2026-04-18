import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function GET(request: Request, { params }: { params: { token: string } }) {
  try {
    const token = (await params).token;
    const file = fileService.getFileByToken(token);
    if (!file) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 404 });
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
    console.error('Error downloading file with token:', error);
    return NextResponse.json({ error: 'Failed to download file' }, { status: 500 });
  }
}
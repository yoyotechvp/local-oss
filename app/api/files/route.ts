import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function GET() {
  try {
    const files = fileService.getFileList();
    return NextResponse.json(files);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to get files' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const isPublic = formData.get('isPublic') === 'true';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await fileService.uploadFile({
      fileName: file.name,
      content: buffer,
      contentType: file.type,
      isPublic
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
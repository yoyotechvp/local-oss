import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const chunkIndex = parseInt(formData.get('chunkIndex') as string);
    const totalChunks = parseInt(formData.get('totalChunks') as string);
    const fileName = formData.get('fileName') as string;
    const contentType = formData.get('contentType') as string;
    const isPublic = formData.get('isPublic') === 'true';

    if (!file || !fileName || !contentType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await fileService.uploadChunk({
      fileName,
      chunkIndex,
      totalChunks,
      chunk: buffer,
      contentType,
      isPublic
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to upload chunk' }, { status: 500 });
  }
}
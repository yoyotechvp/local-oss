import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const chunkIndexStr = formData.get('chunkIndex') as string;
    const totalChunksStr = formData.get('totalChunks') as string;
    const fileName = formData.get('fileName') as string;
    const contentType = formData.get('contentType') as string;
    const isPublic = formData.get('isPublic') === 'true';

    if (!file || !fileName || !contentType || !chunkIndexStr || !totalChunksStr) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const chunkIndex = parseInt(chunkIndexStr);
    const totalChunks = parseInt(totalChunksStr);

    if (isNaN(chunkIndex) || isNaN(totalChunks)) {
      return NextResponse.json({ error: 'Invalid chunkIndex or totalChunks' }, { status: 400 });
    }

    console.log('Uploading chunk:', {
      fileName,
      chunkIndex,
      totalChunks,
      fileSize: file.size,
      contentType,
      isPublic
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await fileService.uploadChunk({
      fileName,
      chunkIndex,
      totalChunks,
      chunk: buffer,
      contentType,
      isPublic
    });

    console.log('Chunk upload result:', result);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error uploading chunk:', error);
    return NextResponse.json({ error: 'Failed to upload chunk', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = parseInt(params.id);
    const { expiresIn = 3600 } = await request.json().catch(() => ({}));
    
    const tempLink = fileService.generateTemporaryLink(id, expiresIn);
    if (!tempLink) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    
    return NextResponse.json({ link: tempLink });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate temporary link' }, { status: 500 });
  }
}
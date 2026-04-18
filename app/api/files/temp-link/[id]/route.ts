import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = parseInt((await params).id);
    const { expiresIn = 3600 } = await request.json().catch(() => ({}));
    
    const tempLink = fileService.generateTemporaryLink(id, expiresIn);
    if (!tempLink) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    
    // 生成完整的链接，包含 origin
    const origin = request.headers.get('origin') || `http://localhost:3001`;
    const fullLink = `${origin}${tempLink}`;
    
    return NextResponse.json({ link: fullLink });
  } catch (error) {
    console.error('Error generating temporary link:', error);
    return NextResponse.json({ error: 'Failed to generate temporary link' }, { status: 500 });
  }
}
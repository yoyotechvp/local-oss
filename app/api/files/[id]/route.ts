import { NextResponse } from 'next/server';
import { fileService } from '@/lib/fileService';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = parseInt((await params).id);
    const file = fileService.getFileById(id);
    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    return NextResponse.json(file);
  } catch (error) {
    console.error('Error getting file:', error);
    return NextResponse.json({ error: 'Failed to get file' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = parseInt((await params).id);
    const success = fileService.deleteFile(id);
    if (!success) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    return NextResponse.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Error deleting file:', error);
    return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
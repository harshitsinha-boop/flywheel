import { NextResponse } from 'next/server';
import { partner360 } from '@/lib/flywheel';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await partner360(id);
  return d ? NextResponse.json(d) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

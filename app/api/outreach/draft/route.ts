import { NextResponse } from 'next/server';
import { makeDraft } from '@/lib/outreach';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { type?: string; id?: string; lang?: string; step?: number; regenerate?: boolean };
  if ((b.type !== 'lead' && b.type !== 'partner') || !b.id) return NextResponse.json({ error: 'type (lead|partner) and id are required' }, { status: 400 });
  try {
    const d = await makeDraft(b.type, b.id, b.lang === 'hi' ? 'hi' : 'en', Number(b.step ?? (b.type === 'partner' ? 3 : 0)), !!b.regenerate);
    return d ? NextResponse.json(d) : NextResponse.json({ error: 'Not found' }, { status: 404 });
  } catch (e) { return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: 500 }); }
}

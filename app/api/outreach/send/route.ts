import { NextResponse } from 'next/server';
import { gate } from '@/lib/gate';
import { sendOutreach } from '@/lib/outreach';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Sends the (possibly edited) message to the OWNER's own WhatsApp + inbox standing in for the partner. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { type?: string; id?: string; step?: number; whatsapp?: string; subject?: string; body?: string; passcode?: string };
  if ((b.type !== 'lead' && b.type !== 'partner') || !b.id || !b.whatsapp) return NextResponse.json({ error: 'type, id and whatsapp text are required' }, { status: 400 });
  const g = gate(b.passcode); if (g) return g;
  const r = await sendOutreach({ type: b.type, id: b.id, step: Number(b.step ?? 0), whatsapp: b.whatsapp, subject: b.subject ?? 'Following up', body: b.body ?? b.whatsapp });
  return NextResponse.json(r, { status: r.error ? 422 : 200 });
}

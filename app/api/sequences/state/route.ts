import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
const OK = ['booked', 'replied', 'closed', 'not_started'];

/** Manual outcome marking (a reply / a booking). The inbound WhatsApp webhook is the stretch version of this. */
export async function POST(req: Request) {
  const { entity_type, entity_id, state } = (await req.json().catch(() => ({}))) as { entity_type?: string; entity_id?: string; state?: string };
  if (!entity_type || !entity_id || !state || !OK.includes(state)) return NextResponse.json({ error: `state must be one of ${OK.join(', ')}` }, { status: 400 });
  await query(`UPDATE sequences SET state = $3, next_touch_at = NULL WHERE entity_type = $1 AND entity_id = $2`, [entity_type, entity_id, state]);
  return NextResponse.json({ ok: true });
}

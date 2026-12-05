import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { mql_id, sr_id } = (await req.json().catch(() => ({}))) as { mql_id?: string; sr_id?: string };
  if (!mql_id || !sr_id) return NextResponse.json({ error: 'mql_id and sr_id are required' }, { status: 400 });
  await query(`INSERT INTO lead_assignments(mql_id, sr_id) VALUES ($1,$2) ON CONFLICT (mql_id) DO UPDATE SET sr_id = EXCLUDED.sr_id, assigned_at = now()`, [mql_id, sr_id]);
  return NextResponse.json({ ok: true });
}

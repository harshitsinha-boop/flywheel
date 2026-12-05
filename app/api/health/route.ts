import { NextResponse } from 'next/server';
import { dbMode, query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [r] = await query<{ n: string }>('SELECT count(*) AS n FROM leads');
    return NextResponse.json({ ok: true, db: dbMode(), leads: Number(r?.n ?? 0) });
  } catch (e) {
    return NextResponse.json({ ok: false, db: dbMode(), error: (e as Error).message }, { status: 500 });
  }
}

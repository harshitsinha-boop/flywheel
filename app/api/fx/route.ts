import { NextResponse } from 'next/server';
import { fxBrlInr } from '@/lib/flywheel';

export const dynamic = 'force-dynamic';
export async function GET() { return NextResponse.json(await fxBrlInr()); }

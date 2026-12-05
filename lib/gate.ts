import { NextResponse } from 'next/server';
import { safeEqual } from './auth';
import { anyMessagingLive } from './integrations/env';

/** Mock mode is open (only writes to the Outbox). Once any channel is live, sending needs DEMO_PASSCODE. */
export function gate(passcode: string | undefined): NextResponse | null {
  if (!anyMessagingLive()) return null;
  const expected = process.env.DEMO_PASSCODE;
  if (!expected) return NextResponse.json({ error: 'Live sending is on but DEMO_PASSCODE is not set, so sending is disabled.' }, { status: 403 });
  if (!passcode || !safeEqual(passcode, expected)) return NextResponse.json({ error: 'Wrong or missing passcode.', needPasscode: true }, { status: 401 });
  return null;
}

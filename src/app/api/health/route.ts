import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Lightweight liveness probe without database or compute module dependencies. */
export async function GET() {
  return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}

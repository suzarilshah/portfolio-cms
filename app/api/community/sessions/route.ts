import { NextResponse } from 'next/server';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { getSpeakerSessions } from '@/lib/sessionize';

export const GET = createSecureAPIHandler(async () => NextResponse.json({ sessions: await getSpeakerSessions() }));

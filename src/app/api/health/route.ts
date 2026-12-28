import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import pkg from '../../../../package.json';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET() {
  const timestamp = new Date().toISOString();
  let databaseStatus: 'connected' | 'degraded' = 'connected';

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    databaseStatus = 'degraded';
  }

  return NextResponse.json(
    {
      status: databaseStatus === 'connected' ? 'ok' : 'degraded',
      appName: 'NEED ELECTRO',
      service: pkg.name || 'need-electro',
      version: pkg.version || '1.7.0',
      commitSha: process.env.NEXT_PUBLIC_GIT_SHA || 'local',
      deployedAt: process.env.NEXT_PUBLIC_DEPLOYED_AT || timestamp,
      environment: process.env.NEXT_PUBLIC_DEPLOY_ENV || process.env.NODE_ENV || 'production',
      database: databaseStatus,
      timestamp,
    },
    {
      status: databaseStatus === 'connected' ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}

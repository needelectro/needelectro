import { PrismaClient as NodePrismaClient } from '@prisma/client';
import { PrismaClient as WasmPrismaClient } from '@prisma/client/wasm';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

type AnyPrismaClient = NodePrismaClient;

const globalForPrisma = globalThis as unknown as {
  prisma: AnyPrismaClient | undefined;
};

// WeakMap keyed by each Cloudflare Worker request's ExecutionContext
// Ensures zero cross-request TCP socket sharing while reusing one client per request
const requestClients = new WeakMap<object, AnyPrismaClient>();

function isCloudflareWorkersRuntime(): boolean {
  return (
    process.env.CLOUDFLARE_WORKERS === 'true' ||
    typeof (globalThis as any).WebSocketPair !== 'undefined'
  );
}

function createWorkersPrismaClient(hyperdriveConnectionString?: string): AnyPrismaClient {
  const connectionString = hyperdriveConnectionString || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Database connection string is not configured in Cloudflare Worker.');
  }

  // Hyperdrive handles TLS to Supabase transparently; direct connections use SSL
  const poolConfig: any = {
    connectionString,
    max: 1,
  };
  if (!hyperdriveConnectionString) {
    poolConfig.ssl = { rejectUnauthorized: false };
  }

  const adapter = new PrismaPg(poolConfig);

  return new WasmPrismaClient({
    adapter,
    log: ['error'],
  }) as unknown as AnyPrismaClient;
}

function getClientForCurrentContext(): AnyPrismaClient {
  if (isCloudflareWorkersRuntime()) {
    try {
      const { ctx, env } = getCloudflareContext();
      const hyperdriveUrl = (env as any)?.HYPERDRIVE?.connectionString as string | undefined;
      if (ctx) {
        let client = requestClients.get(ctx);
        if (!client) {
          client = createWorkersPrismaClient(hyperdriveUrl);
          requestClients.set(ctx, client);
        }
        return client;
      }
      return createWorkersPrismaClient(hyperdriveUrl);
    } catch {
      return createWorkersPrismaClient();
    }
  }

  // Standard Node.js / Vercel / local development singleton
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new NodePrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return globalForPrisma.prisma;
}

export const prisma: AnyPrismaClient = new Proxy({} as AnyPrismaClient, {
  get(_target, prop, receiver) {
    const client = getClientForCurrentContext();
    const value = Reflect.get(client as object, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export default prisma;

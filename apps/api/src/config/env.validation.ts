const INSECURE_SECRETS = new Set([
  'secretkey',
  'secret',
  'your-super-secret-key',
  'changeme',
  'replace-with-at-least-32-chars-random-secret',
  'replace-with-at-least-32-chars-random-refresh-secret',
]);

export interface ValidatedEnv {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  DIRECT_URL?: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  CORS_ORIGINS: string;
  FRONTEND_URL: string;
  TRUST_PROXY_HOPS: number;
}

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = String(config.NODE_ENV || 'development') as ValidatedEnv['NODE_ENV'];
  const databaseUrl = String(config.DATABASE_URL || '').trim();
  if (!databaseUrl && nodeEnv !== 'test') {
    throw new Error('FATAL CONFIG ERROR: DATABASE_URL environment variable is required.');
  }

  const jwtSecret = String(config.JWT_SECRET || '').trim();
  if (!jwtSecret || jwtSecret.length < 32 || INSECURE_SECRETS.has(jwtSecret.toLowerCase())) {
    throw new Error(
      'FATAL CONFIG ERROR: JWT_SECRET must be set to a strong cryptographic secret of at least 32 characters.',
    );
  }

  const rawRefreshSecret = String(config.JWT_REFRESH_SECRET || '').trim();
  const jwtRefreshSecret = rawRefreshSecret || `${jwtSecret}:refresh`;
  if (
    rawRefreshSecret &&
    (rawRefreshSecret.length < 32 || INSECURE_SECRETS.has(rawRefreshSecret.toLowerCase()))
  ) {
    throw new Error(
      'FATAL CONFIG ERROR: JWT_REFRESH_SECRET must be at least 32 characters when provided.',
    );
  }

  const port = Number(config.PORT ?? 5000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`FATAL CONFIG ERROR: Invalid PORT "${config.PORT}".`);
  }

  const trustProxyHops = Number(config.TRUST_PROXY_HOPS ?? 1);

  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    CORS_ORIGINS: String(config.CORS_ORIGINS || 'http://localhost:3000'),
    FRONTEND_URL: String(config.FRONTEND_URL || 'http://localhost:3000'),
    TRUST_PROXY_HOPS: Number.isFinite(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 1,
  };
}

import { ConfigService } from '@nestjs/config';

export function databasePoolPolicy(config: ConfigService) {
  const bounded = (
    name: string,
    fallback: number,
    minimum: number,
    maximum: number,
  ) => {
    const value = Number(config.get(name) ?? fallback);
    if (!Number.isSafeInteger(value) || value < minimum || value > maximum)
      throw new Error('Invalid bounded database configuration: ' + name);
    return value;
  };
  return {
    max: bounded('DB_POOL_MAX', 10, 1, 50),
    connectionTimeoutMillis: bounded(
      'DB_CONNECT_TIMEOUT_MS',
      5000,
      1000,
      15000,
    ),
    idleTimeoutMillis: 30000,
    maxLifetimeSeconds: 300,
    // Server-enforced statement/lock bounds; no query text in error logs.
    options:
      '-c statement_timeout=60000 -c lock_timeout=5000 -c idle_in_transaction_session_timeout=30000',
  };
}

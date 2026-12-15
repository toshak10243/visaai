import { createConnection } from 'net';

export function definitionExpiry(
  version: string,
  maximumHours: number,
  now = Date.now(),
) {
  if (!Number.isInteger(maximumHours) || maximumHours < 1 || maximumHours > 168)
    throw Error('Bounded definition freshness policy required');
  const match = /^ClamAV [^/]{1,40}\/\d{1,12}\/(.{1,120})$/.exec(version);
  if (!match) throw Error('Scanner definition version unavailable');
  const time = Date.parse(
    match[1] + (/(?:GMT|UTC|[+-]\d{4})$/.test(match[1]) ? '' : ' UTC'),
  );
  if (
    !Number.isFinite(time) ||
    time > now + 24 * 3600000 ||
    now - time > maximumHours * 3600000
  )
    throw Error('Scanner definitions stale or clock invalid');
  return time + maximumHours * 3600000;
}
export function scannerVersion(host: string, port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    let value = '',
      settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else resolve(value.replace(/[\0\r\n].*$/s, ''));
    };
    socket.setTimeout(3000, () => finish(Error('Scanner version unavailable')));
    socket.on('connect', () => socket.write('zVERSION\0'));
    socket.on('error', () => finish(Error('Scanner version unavailable')));
    socket.on('end', () => finish(Error('Incomplete scanner version')));
    socket.on('data', (chunk) => {
      value += chunk.toString('utf8');
      if (value.length > 4096) finish(Error('Scanner version limit'));
      else if (/[\0\n]/.test(value)) finish();
    });
  });
}

// Loopback-only operational probe; does not scan student files or invoke paid APIs.
const { createConnection } = require('node:net');
if (process.env.DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT === 'true')
  throw Error(
    'Disable development scanner bypass before operational verification',
  );
const host = process.env.CLAMAV_HOST || '127.0.0.1';
const port = Number(process.env.CLAMAV_PORT || 3310);
if (
  !['127.0.0.1', 'localhost', '::1'].includes(host) ||
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
)
  throw Error('Local scanner probe requires a loopback endpoint');
function command(value) {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    let result = '',
      done = false;
    const finish = (error) => {
      if (done) return;
      done = true;
      socket.destroy();
      error ? reject(error) : resolve(result.replace(/\0.*$/s, ''));
    };
    socket.setTimeout(5000, () => finish(Error('Scanner probe timed out')));
    socket.on('connect', () => socket.write('z' + value + '\0'));
    socket.on('error', () => finish(Error('Local scanner unavailable')));
    socket.on('end', () => finish(Error('Incomplete scanner response')));
    socket.on('data', (chunk) => {
      result += chunk.toString();
      if (result.length > 4096) finish(Error('Oversized response'));
      else if (result.includes('\0') || result.includes('\n')) finish();
    });
  });
}
(async () => {
  const ping = await command('PING');
  if (ping !== 'PONG') throw Error('Unexpected scanner response');
  const version = await command('VERSION');
  if (!version.startsWith('ClamAV ')) throw Error('Unknown scanner version');
  console.log(
    JSON.stringify({
      endpoint: host + ':' + port,
      ping,
      version,
      developmentBypass:
        process.env.DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT === 'true',
    }),
  );
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});

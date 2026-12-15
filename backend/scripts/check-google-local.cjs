// Configuration/authorization-start check only; no authorization code or token exchange.
const fs = require('node:fs/promises');
(async () => {
  const callback = new URL(process.env.GOOGLE_CALLBACK_URL),
    frontend = new URL(process.env.FRONTEND_URL);
  const local = (url) =>
    ['localhost', '127.0.0.1'].includes(url.hostname) &&
    url.protocol === 'http:' &&
    !url.username &&
    !url.password;
  if (
    process.env.NODE_ENV !== 'development' ||
    !local(callback) ||
    !local(frontend) ||
    callback.pathname !== '/api/v1/auth/google/callback'
  )
    throw Error('Unexpected local callback configuration');
  const response = await fetch(callback.origin + '/api/v1/auth/google', {
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
  const location = new URL(response.headers.get('location'));
  const cookies = response.headers.getSetCookie();
  const result = {
    clientConfigured: !!process.env.GOOGLE_CLIENT_ID,
    secretConfigured: !!process.env.GOOGLE_CLIENT_SECRET,
    callback: 'http://localhost:4000/api/v1/auth/google/callback',
    frontend: 'http://localhost:3000',
    authorizationRedirect:
      response.status === 302 && location.hostname === 'accounts.google.com',
    redirectUriMatches:
      location.searchParams.get('redirect_uri') === callback.href,
    clientMatches:
      location.searchParams.get('client_id') === process.env.GOOGLE_CLIENT_ID,
    stateShape: /^[a-f0-9]{64}$/.test(location.searchParams.get('state') || ''),
    pkceS256:
      location.searchParams.get('code_challenge_method') === 'S256' &&
      /^[A-Za-z0-9_-]{43}$/.test(
        location.searchParams.get('code_challenge') || '',
      ),
    stateCookie: cookies.some(
      (c) =>
        c.startsWith('oauth_state=') &&
        /HttpOnly/i.test(c) &&
        /SameSite=Lax/i.test(c) &&
        /Path=\/api\/v1\/auth\/google/.test(c),
    ),
    verifierCookie: cookies.some(
      (c) =>
        c.startsWith('oauth_verifier=') &&
        /HttpOnly/i.test(c) &&
        /SameSite=Lax/i.test(c),
    ),
    consoleConfiguration:
      'Not accessible through local code; interactive owner result remains authoritative',
  };
  const index = process.argv.indexOf('--client-config');
  if (index >= 0) {
    const downloaded = JSON.parse(
      await fs.readFile(process.argv[index + 1], 'utf8'),
    );
    const client = downloaded.web || downloaded.installed;
    if (!client) throw Error('Unsupported Google client configuration');
    result.downloadedClientIdMatches =
      client.client_id === process.env.GOOGLE_CLIENT_ID;
    result.downloadedClientSecretMatches =
      client.client_secret === process.env.GOOGLE_CLIENT_SECRET;
    result.downloadedRedirectUriIncludesCallback = (
      client.redirect_uris || []
    ).includes(callback.href);
  }
  console.log(JSON.stringify(result));
  if (
    Object.entries(result).some(
      ([key, value]) => typeof value === 'boolean' && !value,
    )
  )
    process.exitCode = 1;
})().catch(() => {
  console.error(
    'Google local configuration check incomplete; no raw provider/configuration values emitted',
  );
  process.exitCode = 1;
});

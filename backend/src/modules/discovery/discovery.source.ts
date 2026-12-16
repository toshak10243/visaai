import { lookup } from 'dns/promises';
import { request } from 'https';
import { createHash } from 'crypto';
import { safeLink } from './discovery.model';

export const SOURCE_AGENT = 'AbroadOSCatalogueMonitor';
export function publicIPv4(address: string) {
  const a = address.split('.').map(Number);
  if (a.length !== 4 || a.some((n) => !Number.isInteger(n) || n < 0 || n > 255))
    return false;
  const [x, y, z] = a;
  return !(
    x === 0 ||
    x === 10 ||
    x === 127 ||
    x >= 224 ||
    (x === 169 && y === 254) ||
    (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 168) ||
    (x === 100 && y >= 64 && y <= 127) ||
    (x === 198 && (y === 18 || y === 19)) ||
    (x === 192 && y === 0 && (z === 0 || z === 2)) ||
    (x === 198 && y === 51 && z === 100) ||
    (x === 203 && y === 0 && z === 113)
  );
}
export async function fetchPublicSource(
  url: string,
  origin: string,
  redirects = 0,
): Promise<{ status: number; body: string; type: string }> {
  safeLink(url);
  const u = new URL(url);
  if (u.origin !== origin || (u.port && u.port !== '443') || redirects > 2)
    throw Error('source_redirect_blocked');
  let dnsTimer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([
    lookup(u.hostname, { all: true, family: 4 }),
    new Promise<never>((_, reject) => {
      dnsTimer = setTimeout(() => reject(Error('source_dns_timeout')), 3000);
    }),
  ]).finally(() => clearTimeout(dnsTimer));
  if (!addresses.length || addresses.some((a) => !publicIPv4(a.address)))
    throw Error('source_address_blocked');
  // Pin the vetted address for the connection, including redirects and robots fetches.
  const result = await new Promise<{
    status: number;
    body: string;
    type: string;
    location?: string;
  }>((resolve, reject) => {
    const timer = setTimeout(() => req.destroy(Error('source_timeout')), 8000);
    const req = request(
      u,
      {
        method: 'GET',
        headers: {
          'User-Agent': SOURCE_AGENT,
          Accept: 'text/html,text/plain',
          'Accept-Encoding': 'identity',
        },
        lookup: (_host, options, callback) => {
          if (typeof options === 'object' && options.all)
            callback(null, addresses);
          else callback(null, addresses[0].address, 4);
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (b: Buffer) => {
          size += b.length;
          if (size > 1_000_000) req.destroy(Error('source_too_large'));
          else chunks.push(b);
        });
        res.on('error', reject);
        res.on('end', () =>
          resolve({
            status: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
            type: String(res.headers['content-type'] || ''),
            location: res.headers.location,
          }),
        );
      },
    );
    req.on('error', reject);
    req.on('close', () => clearTimeout(timer));
    req.end();
  });
  if ([301, 302, 303, 307, 308].includes(result.status)) {
    if (!result.location) throw Error('source_redirect_blocked');
    return fetchPublicSource(
      new URL(result.location, url).href,
      origin,
      redirects + 1,
    );
  }
  return result;
}
// Conservative robots subset: unknown pattern syntax fails closed. Longest rule wins.
export function robotsAllowed(text: string, path: string) {
  const groups: {
    agents: string[];
    rules: { allow: boolean; path: string }[];
    delay: number;
  }[] = [];
  let group = {
    agents: [] as string[],
    rules: [] as { allow: boolean; path: string }[],
    delay: 0,
  };
  let directivesSeen = false;
  for (const line of text.split(/\r?\n/)) {
    const cleaned = line.split('#')[0].trim();
    const colon = cleaned.indexOf(':');
    if (colon < 0) continue;
    const key = cleaned.slice(0, colon).trim().toLowerCase(),
      value = cleaned.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (directivesSeen) {
        groups.push(group);
        group = { agents: [], rules: [], delay: 0 };
        directivesSeen = false;
      }
      group.agents.push(value.toLowerCase());
    } else if (key === 'allow' || key === 'disallow') {
      directivesSeen = true;
      if (value) group.rules.push({ allow: key === 'allow', path: value });
    } else if (key === 'crawl-delay') {
      directivesSeen = true;
      group.delay = Number(value);
      if (!Number.isFinite(group.delay) || group.delay < 0) return false;
    }
  }
  groups.push(group);
  const specific = groups.filter((g) =>
    g.agents.some(
      (a) => !!a && a !== '*' && SOURCE_AGENT.toLowerCase().includes(a),
    ),
  );
  const selected = specific.length
    ? specific
    : groups.filter((g) => g.agents.includes('*'));
  if (!selected.length) return false;
  if (selected.some((g) => g.delay > 30)) return false;
  const rules = selected.flatMap((g) => g.rules);
  if (rules.some((r) => /[*$]/.test(r.path))) return false;
  const matching = rules
    .filter((r) => path.startsWith(r.path))
    .sort(
      (a, b) =>
        b.path.length - a.path.length || Number(b.allow) - Number(a.allow),
    );
  return !matching.length || matching[0].allow;
}
export function sourceSnapshot(html: string) {
  const text = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, '\n')
    .replace(/&(?:nbsp|amp|quot|lt|gt);/g, ' ')
    .split(/\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const digest = (s: string) => createHash('sha256').update(s).digest('hex');
  const labels = {
    tuition: /tuition|fees|scholarship/i,
    admission:
      /admission|entry requirement|qualification|prerequisite|ielts|toefl|pearson|english language/i,
    intakes: /intake|start date|commenc/i,
    deadlines: /deadline|closing date|apply by/i,
  };
  const sections = Object.fromEntries(
    Object.entries(labels).map(([key, re]) => [
      key,
      digest(
        text
          .flatMap((s, i) => (re.test(s) ? text.slice(i, i + 7) : []))
          .join('\n'),
      ),
    ]),
  );
  return {
    digest: digest(text.join('\n')),
    sections,
    archivalCandidate: text.some((s) =>
      /programme (?:is )?(?:no longer offered|discontinued|archived)|course (?:is )?(?:closed|discontinued)/i.test(
        s,
      ),
    ),
    characters: text.join('\n').length,
  };
}

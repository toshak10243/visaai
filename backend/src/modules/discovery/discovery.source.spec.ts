import {
  publicIPv4,
  robotsAllowed,
  sourceSnapshot,
  fetchPublicSource,
} from './discovery.source';
describe('bounded catalogue source observation', () => {
  it('does not interpret an HTML robots challenge or empty policy as permission', () => {
    expect(robotsAllowed('<html>Access denied</html>', '/course')).toBe(false);
    expect(robotsAllowed('', '/course')).toBe(false);
  });
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.1.1',
    '224.0.0.1',
    '198.18.0.1',
    '192.0.2.1',
    '203.0.113.1',
    '999.0.0.1',
    '::1',
  ])('rejects non-public address %s', (address) =>
    expect(publicIPv4(address)).toBe(false),
  );
  it('accepts globally routable IPv4 only', () =>
    expect(publicIPv4('8.8.8.8')).toBe(true));
  it('honours longest robots rule and allow tie', () => {
    const text =
      'User-agent: *\nDisallow: /\nAllow: /courses\nDisallow: /courses/private';
    expect(robotsAllowed(text, '/courses/public')).toBe(true);
    expect(robotsAllowed(text, '/courses/private')).toBe(false);
    expect(robotsAllowed('User-agent: *\nDisallow: /a\nAllow: /a', '/a')).toBe(
      true,
    );
  });
  it('keeps empty-disallow groups separate and agent-specific rules', () => {
    expect(
      robotsAllowed(
        'User-agent: AbroadOSCatalogueMonitor\nDisallow:\nUser-agent: *\nDisallow: /',
        '/course',
      ),
    ).toBe(true);
    expect(
      robotsAllowed(
        'User-agent: OtherBot\nDisallow:\nUser-agent: *\nDisallow: /',
        '/course',
      ),
    ).toBe(false);
  });
  it.each([
    'User-agent: *\nDisallow: /*private',
    'User-agent: *\nCrawl-delay: 40',
    'User-agent: *\nCrawl-delay: invalid',
  ])('fails closed on unsupported robots policy', (text) =>
    expect(robotsAllowed(text, '/course')).toBe(false),
  );
  it('hashes relevant sections without retaining source text or scripts', () => {
    const first = sourceSnapshot(
      '<h1>Tuition</h1><p>100</p><script>secret</script>',
    );
    const second = sourceSnapshot('<h1>Tuition</h1><p>200</p>');
    expect(first.digest).not.toBe(second.digest);
    expect(first.sections.tuition).not.toBe(second.sections.tuition);
    expect(JSON.stringify(first)).not.toContain('secret');
    expect(first.characters).toBe(11);
    expect(
      sourceSnapshot('<p>Programme is no longer offered</p>').archivalCandidate,
    ).toBe(true);
  });
  it('blocks cross-origin and custom-port fetches before network access', async () => {
    await expect(
      fetchPublicSource('https://example.org/course', 'https://other.org'),
    ).rejects.toThrow('source_redirect_blocked');
    await expect(
      fetchPublicSource(
        'https://example.org:8443/course',
        'https://example.org:8443',
      ),
    ).rejects.toThrow('source_redirect_blocked');
  });
});

import { corsConfigFromEnv, isAllowedOrigin, isPrivateNetworkHost } from './cors.js';

describe('CORS origins', () => {
  const localOnly = corsConfigFromEnv({});
  const withLan = corsConfigFromEnv({ ALLOW_LAN_ORIGINS: 'true' });

  it('allows the local web app by default', () => {
    expect(isAllowedOrigin('http://localhost:5173', localOnly)).toBe(true);
  });

  it('allows requests with no Origin (curl, server-to-server)', () => {
    expect(isAllowedOrigin(undefined, localOnly)).toBe(true);
  });

  it('accepts a comma-separated WEB_ORIGIN list', () => {
    const config = corsConfigFromEnv({ WEB_ORIGIN: 'http://localhost:5173, https://app.example.com' });
    expect(isAllowedOrigin('https://app.example.com', config)).toBe(true);
    expect(isAllowedOrigin('https://evil.example.com', config)).toBe(false);
  });

  it('refuses home-network origins unless ALLOW_LAN_ORIGINS=true', () => {
    expect(isAllowedOrigin('http://172.17.1.240:5173', localOnly)).toBe(false);
    expect(isAllowedOrigin('http://172.17.1.240:5173', withLan)).toBe(true);
    expect(isAllowedOrigin('http://192.168.0.12:5173', withLan)).toBe(true);
    expect(isAllowedOrigin('http://10.0.0.5:5173', withLan)).toBe(true);
  });

  it('never opens up public addresses or other sites, even with LAN on', () => {
    expect(isAllowedOrigin('http://8.8.8.8:5173', withLan)).toBe(false);
    expect(isAllowedOrigin('http://172.32.0.1:5173', withLan)).toBe(false); // just outside 172.16–31
    expect(isAllowedOrigin('https://evil.example.com', withLan)).toBe(false);
    expect(isAllowedOrigin('http://192.168.1.5.evil.com', withLan)).toBe(false);
    expect(isAllowedOrigin('not a url', withLan)).toBe(false);
  });

  it('recognises private network hosts', () => {
    expect(['10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1'].map(isPrivateNetworkHost)).toEqual([true, true, true, true]);
    expect(['172.15.0.1', '192.169.1.1', '11.0.0.1', 'localhost', '300.1.1.1'].map(isPrivateNetworkHost)).toEqual([false, false, false, false, false]);
  });
});

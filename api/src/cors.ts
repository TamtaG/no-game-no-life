/**
 * Which websites may call the API from a browser (CORS).
 *
 * - WEB_ORIGIN: comma-separated list of allowed origins (default http://localhost:5173).
 * - ALLOW_LAN_ORIGINS=true (local development only): also allow pages served from a
 *   private home-network address, e.g. http://192.168.1.20:5173, so a phone on the same
 *   Wi-Fi can use the app. Never turn this on for a deployed server.
 */

export interface CorsConfig {
  allowed: string[];
  allowLan: boolean;
}

export function corsConfigFromEnv(env: NodeJS.ProcessEnv): CorsConfig {
  return {
    allowed: (env.WEB_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    allowLan: env.ALLOW_LAN_ORIGINS === 'true',
  };
}

/** True for 10.x.x.x, 172.16–31.x.x and 192.168.x.x (addresses that only exist inside a home or office network). */
export function isPrivateNetworkHost(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export function isAllowedOrigin(origin: string | undefined, config: CorsConfig): boolean {
  if (!origin) return true; // not a browser cross-origin request (curl, server-to-server)
  if (config.allowed.includes(origin)) return true;
  if (!config.allowLan) return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && isPrivateNetworkHost(url.hostname);
  } catch {
    return false;
  }
}

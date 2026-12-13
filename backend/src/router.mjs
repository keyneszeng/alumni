import { URL } from 'node:url';

export class Router {
  constructor() {
    this.routes = [];
  }

  register(method, pattern, handler) {
    const keys = [];
    const regexStr = pattern
      .replace(/\/:([a-zA-Z0-9_]+)/g, (_, key) => {
        keys.push(key);
        return '/([^/]+)';
      });
    this.routes.push({
      method: method.toUpperCase(),
      regex: new RegExp(`^${regexStr}$`),
      keys,
      handler
    });
  }

  get(pattern, handler) { this.register('GET', pattern, handler); }
  post(pattern, handler) { this.register('POST', pattern, handler); }
  put(pattern, handler) { this.register('PUT', pattern, handler); }
  patch(pattern, handler) { this.register('PATCH', pattern, handler); }
  delete(pattern, handler) { this.register('DELETE', pattern, handler); }

  match(method, pathname) {
    const upper = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== upper) continue;
      const m = pathname.match(route.regex);
      if (!m) continue;
      const params = {};
      route.keys.forEach((key, idx) => {
        params[key] = decodeURIComponent(m[idx + 1]);
      });
      return { handler: route.handler, params };
    }
    return null;
  }
}

export async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export function parseUrl(req) {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const query = {};
  for (const [k, v] of urlObj.searchParams.entries()) {
    query[k] = v;
  }
  return { pathname: urlObj.pathname, query };
}

import http from 'node:http';
import { config } from './config.mjs';
import { DataStore } from './store.mjs';
import { Router, readJsonBody, parseUrl } from './router.mjs';
import { extractBearerUser } from './middleware/auth.mjs';
import { registerAllRoutes } from './routes/index.mjs';

export function createApp(customStore) {
  const store = customStore || new DataStore();
  const router = new Router();
  registerAllRoutes(router, store);

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const sendJson = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
    };

    try {
      const { pathname, query } = parseUrl(req);
      const matched = router.match(req.method, pathname);
      if (!matched) {
        return sendJson(404, { code: 404, message: `Not Found: ${req.method} ${pathname}` });
      }
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readJsonBody(req) : {};
      const user = extractBearerUser(req, store);
      const ctx = { req, res, params: matched.params, query, body, user, json: sendJson };
      await matched.handler(ctx);
    } catch (err) {
      sendJson(400, { code: 400, message: err.message || 'Bad Request' });
    }
  });

  return { server, store };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { server } = createApp();
  server.listen(config.port, config.host, () => {
    console.log(`[alumni-backend] listening on http://${config.host}:${config.port}`);
  });
}

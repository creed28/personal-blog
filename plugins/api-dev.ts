import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin, type ViteDevServer } from 'vite';

type Handler = (request: Request) => Promise<Response> | Response;

const SHELL_KEYS = Symbol.for('api-dev.shellEnvKeys');
const globals = globalThis as { [SHELL_KEYS]?: Set<string> };
const shellEnvKeys = (globals[SHELL_KEYS] ??= new Set(
  Object.keys(process.env)
));

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }

  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      headers.set(key, value.join(', '));
    }
  }

  if (!headers.has('x-forwarded-for') && req.socket.remoteAddress) {
    headers.set('x-forwarded-for', req.socket.remoteAddress);
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

  return new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, {
    method: req.method,
    headers,
    body: hasBody && chunks.length ? Buffer.concat(chunks) : undefined
  });
}

async function sendResponse(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function handle(
  server: ViteDevServer,
  req: IncomingMessage,
  res: ServerResponse
) {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const name = pathname.replace(/^\/api\//, '').replace(/\/$/, '');

  // Like Vercel, segments starting with `_` are private modules, not routes.
  if (!/^[a-zA-Z0-9][\w-]*(\/[a-zA-Z0-9][\w-]*)*$/.test(name)) {
    return sendResponse(
      res,
      Response.json({ error: 'Not found' }, { status: 404 })
    );
  }

  let mod: Record<string, unknown>;

  try {
    mod = await server.ssrLoadModule(`/api/${name}.ts`);
  } catch {
    return sendResponse(
      res,
      Response.json({ error: 'Not found' }, { status: 404 })
    );
  }

  const handler = mod[req.method ?? 'GET'] as Handler | undefined;

  if (typeof handler !== 'function') {
    return sendResponse(
      res,
      Response.json({ error: 'Method not allowed' }, { status: 405 })
    );
  }

  try {
    await sendResponse(res, await handler(await toRequest(req)));
  } catch (err) {
    server.config.logger.error(`[api-dev] /api/${name}: ${String(err)}`);
    await sendResponse(
      res,
      Response.json({ error: 'Internal server error' }, { status: 500 })
    );
  }
}

/** Serves Vercel-style `api/*.ts` functions (Web Request/Response handlers) during `vite dev`. */
export default function apiDev(): Plugin {
  return {
    name: 'api-dev',
    apply: 'serve',
    configureServer(server) {
      // Re-read .env files on every API request so edits apply without a
      // restart. Variables set in the real shell environment still win.
      const syncEnv = () => {
        const env = loadEnv(
          server.config.mode,
          server.config.envDir || process.cwd(),
          ''
        );

        for (const [key, value] of Object.entries(env)) {
          if (!shellEnvKeys.has(key)) {
            process.env[key] = value;
          }
        }
      };

      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          return next();
        }

        syncEnv();
        handle(server, req, res).catch(next);
      });
    }
  };
}

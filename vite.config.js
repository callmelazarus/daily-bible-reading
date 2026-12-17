import { defineConfig, loadEnv } from 'vite';

// Dev only: serve /api/passage from api/passage.js so `npm run dev` works without `vercel dev`.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/passage', async (req, res) => {
        Object.assign(process.env, env);
        const { default: handler } = await server.ssrLoadModule('/api/passage.js');
        const query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
        const out = { headers: {}, code: 200 };
        const r = {
          status(c) { out.code = c; return r; },
          setHeader(k, v) { out.headers[k] = v; },
          json(b) {
            res.statusCode = out.code;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(b));
          },
        };
        await handler({ query }, r);
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [localApi(loadEnv(mode, process.cwd(), ''))],
  test: { environment: 'jsdom' },
}));

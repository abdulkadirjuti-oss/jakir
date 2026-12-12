import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import removeBgHandler from './api/remove-bg.js';
import sitemapHandler from './api/sitemap.js';
import { attachLiveWebSocketServer, listLiveVoicesHandler } from './server/liveBridge.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/remove-bg', (req, res) => removeBgHandler(req, res));
  app.get('/api/live/voices', (req, res) => listLiveVoicesHandler(req, res));
  app.get('/api/sitemap', (req, res) => sitemapHandler(req, res));
  app.get('/sitemap.xml', (req, res) => sitemapHandler(req, res));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        return next();
      }
      const candidate = path.join(distDir, req.path);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return res.sendFile(candidate);
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachLiveWebSocketServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`KitFlow server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

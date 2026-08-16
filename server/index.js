import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 5173);
const production = process.env.NODE_ENV === 'production';
const { app } = createApp();

if (production) {
  const dist = path.resolve('dist');
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

app.listen(port, '0.0.0.0', () => console.log(`SpaceWars disponible en http://localhost:${port}`));

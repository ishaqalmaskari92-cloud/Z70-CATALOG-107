import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog } from './sources.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
const IMG_HOSTS = new Set(['image.tmdb.org', 's4.anilist.co', 'cdn.discordapp.com']);

export function startServer() {
  const app = express();
  app.use(express.json());

  // تبادل رمز OAuth الخاص بـ Discord
  app.post('/api/token', async (req, res) => {
    try {
      const r = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: 'authorization_code',
          code: String(req.body?.code || '')
        })
      });
      const j = await r.json();
      if (!r.ok) return res.status(400).json({ error: j.error_description || j.error });
      res.json({ access_token: j.access_token });
    } catch {
      res.status(502).json({ error: 'تعذر الاتصال بـ Discord' });
    }
  });

  app.get('/api/catalog', async (req, res) => {
    try {
      res.json(await catalog(req.query));
    } catch (e) {
      res.status(e.status || 502).json({ error: e.message || 'خطأ في المصدر' });
    }
  });

  // وسيط للصور: Activities تمنع الصور الخارجية المباشرة
  app.get('/api/img', async (req, res) => {
    let u;
    try { u = new URL(String(req.query.u)); } catch { return res.sendStatus(400); }
    if (u.protocol !== 'https:' || !IMG_HOSTS.has(u.hostname)) return res.sendStatus(403);
    try {
      const r = await fetch(u);
      if (!r.ok) return res.sendStatus(502);
      res.set('Content-Type', r.headers.get('content-type') || 'image/jpeg');
      res.set('Cache-Control', 'public, max-age=604800');
      res.send(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.sendStatus(502);
    }
  });

  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

  const port = process.env.PORT || 3001;
  app.listen(port, () => console.log(`الخادم يعمل على المنفذ ${port}`));
}

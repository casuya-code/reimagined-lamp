import type { Request, Response } from 'express';

type Client = { id: string; name: string; room: string; res: Response; lastSeen: number };
const rooms = new Map<string, Map<string, Client>>();

function getRoom(room: string) {
  if (!rooms.has(room)) rooms.set(room, new Map());
  return rooms.get(room)!;
}

function broadcast(room: string, data: any, exceptId?: string) {
  const r = rooms.get(room);
  if (!r) return;
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const [id, client] of r) {
    if (exceptId && id === exceptId) continue;
    try { client.res.write(payload); } catch { /* drop on write error */ }
  }
}

export function collabStream(req: Request, res: Response) {
  const room = String(req.query.room || 'default').slice(0, 64);
  const name = String(req.query.name || 'Artist').slice(0, 40);
  const id = String(req.query.userId || Math.random().toString(36).slice(2)).slice(0, 64);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client: Client = { id, name, room, res, lastSeen: Date.now() };
  getRoom(room).set(id, client);

  // announce join
  broadcast(room, { type: 'presence-join', user: { id, name } }, id);
  // send current users to newcomer
  const users = Array.from(getRoom(room).values()).map(c => ({ id: c.id, name: c.name }));
  res.write(`data: ${JSON.stringify({ type: 'presence-list', users })}\n\n`);

  const heartbeat = setInterval(() => {
    try { res.write(`: ping\n\n`); } catch {}
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    const r = rooms.get(room);
    r?.delete(id);
    broadcast(room, { type: 'presence-leave', userId: id });
    if (r && r.size === 0) rooms.delete(room);
  });
}

export function collabSend(req: Request, res: Response) {
  const { room = 'default', userId = '', type, payload } = req.body || {};
  const r = String(room).slice(0, 64);
  const uid = String(userId).slice(0, 64);
  const t = String(type || '').slice(0, 64);
  if (!t) return res.status(400).json({ message: 'type is required' });
  // basic payload size guard
  const raw = JSON.stringify(payload ?? null);
  if (raw.length > 2_000_000) return res.status(413).json({ message: 'payload too large' });
  broadcast(r, { type: t, payload, from: uid, at: Date.now() }, uid);
  // update lastSeen
  const client = rooms.get(r)?.get(uid);
  if (client) client.lastSeen = Date.now();
  return res.json({ ok: true });
}

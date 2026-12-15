import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dns from 'node:dns/promises';
import net from 'node:net';
import { setupNotifications, now } from './notify.js';
import { setupSplashes } from './splash.js';
import { setupCrew } from './crew.js';
import { setupGroups } from './groups.js';
import { setupMedia } from './media.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
// The Fahrplan site itself has no JSON export; the official merged schedule lives on api.events.ccc.de.
const SCHEDULE_URL = process.env.SCHEDULE_URL || 'https://api.events.ccc.de/congress/2026/schedule.json';
// 'all' = load everything and filter in the UI (default), 'main' = only load the curated Fahrplan talks
const SCHEDULE_SCOPE = (process.env.SCHEDULE_SCOPE || 'all').toLowerCase();
const SCHEDULE_FILE = process.env.SCHEDULE_FILE || ''; // optional local file, overrides URL
const REFRESH_MINUTES = Number(process.env.REFRESH_MINUTES || 15);
const STATUSES = ['thinking', 'going', 'not_going'];

fs.mkdirSync(DATA_DIR, { recursive: true });
const CACHE_FILE = path.join(DATA_DIR, 'schedule-cache.json');

// Fail early with a clear message if the data directory (or files in it) are not writable.
for (const f of [DATA_DIR, ...['picker.db', 'picker.db-wal', 'picker.db-shm', 'schedule-cache.json']
  .map((n) => path.join(DATA_DIR, n)).filter((p) => fs.existsSync(p))]) {
  try {
    fs.accessSync(f, fs.constants.W_OK);
  } catch {
    const uid = process.getuid?.(), gid = process.getgid?.();
    console.error(`[startup] ${f} is not writable by uid ${uid}:${gid}.\n` +
      `  Fix the ownership of the volume, e.g.:\n` +
      `  docker compose run --rm --user root fahrplan-picker chown -R ${uid}:${gid} ${DATA_DIR}`);
    process.exit(1);
  }
}

// ---------- database ----------
const db = new DatabaseSync(path.join(DATA_DIR, 'picker.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    nick TEXT PRIMARY KEY COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS events_seen (
    id TEXT PRIMARY KEY,
    first_seen TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS avatars (
    nick TEXT PRIMARY KEY COLLATE NOCASE REFERENCES users(nick) ON DELETE CASCADE,
    data BLOB NOT NULL,
    type TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS votes (
    nick TEXT NOT NULL COLLATE NOCASE REFERENCES users(nick) ON DELETE CASCADE,
    event_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('thinking','going','not_going')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (nick, event_id)
  );
`);
const q = {
  users: db.prepare(`
    SELECT u.nick, u.created_at, a.updated_at AS avatar
    FROM users u LEFT JOIN avatars a ON a.nick = u.nick
    ORDER BY u.nick COLLATE NOCASE`),
  getAvatar: db.prepare('SELECT data, type, updated_at FROM avatars WHERE nick = ?'),
  setAvatar: db.prepare(`
    INSERT INTO avatars (nick, data, type) VALUES (?, ?, ?)
    ON CONFLICT (nick) DO UPDATE SET data = excluded.data, type = excluded.type, updated_at = datetime('now')`),
  deleteAvatar: db.prepare('DELETE FROM avatars WHERE nick = ?'),
  getUser: db.prepare('SELECT nick FROM users WHERE nick = ?'),
  addUser: db.prepare('INSERT OR IGNORE INTO users (nick) VALUES (?)'),
  votes: db.prepare('SELECT nick, event_id AS eventId, status, updated_at AS updatedAt FROM votes'),
  upsertVote: db.prepare(`
    INSERT INTO votes (nick, event_id, status) VALUES (?, ?, ?)
    ON CONFLICT (nick, event_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')`),
  deleteVote: db.prepare('DELETE FROM votes WHERE nick = ? AND event_id = ?'),
};

// ---------- schedule ----------
let schedule = { conference: null, events: [], fetchedAt: null, source: null, error: null };

const pad = (n) => String(n).padStart(2, '0');
function durationToMinutes(d) {
  if (typeof d === 'number') return d;
  const parts = String(d || '0:00').split(':').map(Number);
  return parts.length === 3 ? parts[0] * 60 + parts[1] + parts[2] / 60 : parts[0] * 60 + (parts[1] || 0);
}

function isCcc(assembly) {
  if (!assembly) return false;
  // api.events.ccc.de gives the assembly as an object {type, name, slug, guid}; older exports as a string
  const names = typeof assembly === 'object' ? [assembly.name, assembly.slug] : [assembly];
  return names.some((n) => String(n ?? '').trim().toLowerCase() === 'ccc');
}

/**
 * Which part of the Fahrplan an event belongs to (same split as fahrplan.events.ccc.de):
 *  curated        – talks from the official CfP, in rooms run by the CCC
 *  assembly       – events from an assembly's own call/schedule (they have an origin_url)
 *  self_organized – sessions created directly in the Hub (no origin_url)
 */
function categoryOf(ev, meta, hasRoomMeta) {
  if (!hasRoomMeta && !('origin_url' in ev)) return 'curated'; // plain single-source schedule
  if (isCcc(meta?.assembly) || /cfp\.cccv\.de\/[^/]*c3\/talk\//i.test(ev.origin_url || '')) return 'curated';
  return ev.origin_url ? 'assembly' : 'self_organized';
}

/** Short human description of where a room is, e.g. "Hall A4" (from the room's description). */
function roomLocation(meta) {
  const d = String(meta?.description_en || meta?.description || '').split(/\r?\n/)[0].trim();
  return d.length > 80 ? d.slice(0, 77) + '…' : d;
}

function isRecorded(ev, meta) {
  if (typeof ev.do_not_record === 'boolean') return !ev.do_not_record;
  return meta?.features?.recording === 'record_by_default';
}

/** Normalise a frab / pretalx / C3VOC "schedule.json" into a flat event list. */
function normalise(raw) {
  const conf = raw.schedule?.conference ?? raw.conference ?? raw;
  const roomMeta = Object.fromEntries((conf.rooms ?? []).map((r) => [r.name, r]));
  const hasRoomMeta = (conf.rooms ?? []).length > 0;
  const trackColor = Object.fromEntries((conf.tracks ?? []).map((t) => [t.name, t.color]));
  const events = [];
  for (const day of conf.days ?? []) {
    for (const [roomName, roomEvents] of Object.entries(day.rooms ?? {})) {
      for (const ev of roomEvents ?? []) {
        const start = new Date(ev.date);
        if (Number.isNaN(start.getTime())) continue;
        const end = new Date(start.getTime() + durationToMinutes(ev.duration) * 60000);
        const meta = roomMeta[ev.room] ?? roomMeta[roomName];
        const category = categoryOf(ev, meta, hasRoomMeta);
        if (SCHEDULE_SCOPE === 'main' && category !== 'curated') continue;
        events.push({
          id: String(ev.guid ?? ev.id),
          num: ev.id != null ? String(ev.id) : '',                                   // numeric id (frab/pretalx)
          code: ((ev.origin_url || ev.url || '').match(/\/talk\/([A-Za-z0-9]+)\/?/) || [])[1] || '', // pretalx talk code
          slug: ev.slug || '',
          title: ev.title ?? '(untitled)',
          subtitle: ev.subtitle || '',
          start: start.toISOString(),
          end: end.toISOString(),
          localStart: ev.start || '',
          duration: ev.duration || '',
          day: day.date,
          dayIndex: day.index,
          room: ev.room || roomName,
          track: ev.track || '',
          type: ev.type || '',
          language: ev.language || '',
          abstract: ev.abstract || '',
          persons: (ev.persons ?? []).map((p) => p.public_name ?? p.name ?? p.full_public_name).filter(Boolean),
          url: ev.url || '',
          category,
          recorded: isRecorded(ev, meta),
          location: roomLocation(meta),
        });
      }
    }
  }
  events.sort((a, b) => a.start.localeCompare(b.start) || a.room.localeCompare(b.room));
  return {
    conference: {
      title: conf.title || 'Congress',
      acronym: conf.acronym || '',
      start: conf.start,
      end: conf.end,
      timeZone: conf.time_zone_name || 'Europe/Berlin',
      version: raw.schedule?.version || '',
      days: (conf.days ?? []).map((d) => ({ index: d.index, date: d.date })),
      tracks: (conf.tracks ?? []).map((t) => ({ name: t.name, color: t.color })),
    },
    events,
  };
}

/**
 * Remember which talks we've seen. Returns the talks that are new since the last load and keeps
 * schedule.added = talks first seen in the last 3 days (shown by Clippy as "new talks").
 * The very first load only records everything, so nothing is announced as "new" then.
 */
function trackNewEvents(events) {
  const firstRun = db.prepare('SELECT COUNT(*) AS n FROM events_seen').get().n === 0;
  const has = db.prepare('SELECT 1 FROM events_seen WHERE id = ?');
  const add = db.prepare('INSERT INTO events_seen (id, first_seen) VALUES (?, ?)');
  const stamp = new Date(now()).toISOString();
  const fresh = [];
  for (const e of events) {
    if (has.get(e.id)) continue;
    add.run(e.id, firstRun ? '1970-01-01T00:00:00.000Z' : stamp);
    if (!firstRun) fresh.push(e);
  }
  const since = new Date(now() - 3 * 86400000).toISOString();
  const recent = new Map(db.prepare('SELECT id, first_seen FROM events_seen WHERE first_seen > ?').all(since).map((r) => [r.id, r.first_seen]));
  schedule.added = events.filter((e) => recent.has(e.id))
    .map((e) => ({ id: e.id, title: e.title, start: e.start, room: e.room, category: e.category, firstSeen: recent.get(e.id) }));
  if (fresh.length) console.log(`[schedule] ${fresh.length} new talk(s)`);
  return fresh.map((e) => ({ id: e.id, title: e.title, start: e.start, room: e.room, category: e.category }));
}

async function loadSchedule() {
  try {
    let raw;
    if (SCHEDULE_FILE) {
      raw = JSON.parse(fs.readFileSync(SCHEDULE_FILE, 'utf8'));
    } else {
      const res = await fetch(SCHEDULE_URL, { headers: { 'User-Agent': 'fahrplan-picker/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${SCHEDULE_URL}`);
      raw = await res.json();
      try {
        fs.writeFileSync(CACHE_FILE, JSON.stringify(raw));
      } catch (err) {
        console.warn(`[schedule] could not write cache (${err.code}) – continuing without it`);
      }
    }
    schedule = { ...normalise(raw), fetchedAt: new Date().toISOString(), source: SCHEDULE_FILE || SCHEDULE_URL, error: null };
    const newOnes = trackNewEvents(schedule.events);
    console.log(`[schedule] loaded ${schedule.events.length} events (scope: ${SCHEDULE_SCOPE}) from ${schedule.source}`);
    broadcast('schedule', { fetchedAt: schedule.fetchedAt, added: newOnes });
  } catch (err) {
    console.error('[schedule] load failed:', err.message);
    if (!schedule.events.length && fs.existsSync(CACHE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      const stat = fs.statSync(CACHE_FILE);
      schedule = { ...normalise(raw), fetchedAt: stat.mtime.toISOString(), source: 'cache' };
      console.log(`[schedule] using cached copy (${schedule.events.length} events)`);
    }
    schedule.error = err.message;
  }
}

// ---------- live updates (Server-Sent Events) ----------
const clients = new Set();
function broadcast(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

// ---------- http ----------
const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(ROOT, 'public')));
app.get('/vendor/vue.js', (_req, res) =>
  res.sendFile(path.join(ROOT, 'node_modules/vue/dist/vue.esm-browser.prod.js')));

function cleanNick(n) {
  const nick = String(n ?? '').trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{N} _.\-]{1,24}$/u.test(nick) ? nick : null;
}

app.get('/api/schedule', (_req, res) => res.json({ ...schedule, serverNow: new Date(now()).toISOString() }));
app.get('/api/users', (_req, res) => res.json(q.users.all()));
app.get('/api/votes', (_req, res) => res.json(q.votes.all()));

app.post('/api/users', (req, res) => {
  const nick = cleanNick(req.body?.nick);
  if (!nick) return res.status(400).json({ error: 'Nickname: 1–24 letters, digits, space, _ . -' });
  const created = q.addUser.run(nick).changes > 0;
  const user = q.getUser.get(nick); // returns the canonical spelling if it already existed
  if (created) broadcast('users', {});
  res.status(created ? 201 : 200).json({ nick: user.nick, created });
});

app.put('/api/votes', (req, res) => {
  const user = q.getUser.get(cleanNick(req.body?.nick) ?? '');
  const eventId = String(req.body?.eventId ?? '');
  const status = req.body?.status ?? null;
  if (!user) return res.status(400).json({ error: 'Unknown nickname' });
  if (!schedule.events.some((e) => e.id === eventId)) return res.status(400).json({ error: 'Unknown event' });
  if (status !== null && !STATUSES.includes(status)) return res.status(400).json({ error: 'Bad status' });

  if (status === null) q.deleteVote.run(user.nick, eventId);
  else q.upsertVote.run(user.nick, eventId, status);
  broadcast('vote', { nick: user.nick, eventId, status });
  res.json({ ok: true });
});

app.get('/api/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); clients.delete(res); });
});

// ---------- profile pictures ----------
const AVATAR_MAX = 512 * 1024;
function imageType(buf) {
  if (buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 3) === 'GIF') return 'image/gif';
  return null;
}

// The browser crops/resizes the picture (256×256) before uploading it as raw image bytes.
app.put('/api/users/:nick/avatar', express.raw({ type: 'image/*', limit: AVATAR_MAX }), (req, res) => {
  const user = q.getUser.get(cleanNick(req.params.nick) ?? '');
  if (!user) return res.status(404).json({ error: 'Unknown nickname' });
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const type = imageType(buf);
  if (!type) return res.status(400).json({ error: 'Please send a PNG, JPEG, WebP or GIF image' });
  q.setAvatar.run(user.nick, buf, type);
  broadcast('users', {});
  res.json({ ok: true });
});

app.delete('/api/users/:nick/avatar', (req, res) => {
  const user = q.getUser.get(cleanNick(req.params.nick) ?? '');
  if (!user) return res.status(404).json({ error: 'Unknown nickname' });
  q.deleteAvatar.run(user.nick);
  broadcast('users', {});
  res.json({ ok: true });
});

app.get('/api/users/:nick/avatar', (req, res) => {
  const a = q.getAvatar.get(cleanNick(req.params.nick) ?? '');
  if (!a) return res.status(404).end();
  // URLs carry ?v=<updated_at>, so a long cache is safe
  res.set({ 'Content-Type': a.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
  res.send(Buffer.from(a.data));
});

// "Load picture from a link": the server fetches the image (browsers usually can't, because of CORS).
// Guarded against requests into the local network (SSRF): only http(s), public IPs, ≤ 5 MB, images only.
function isPrivateIp(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') ||
      v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb') || v.startsWith('ff');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('That is not a valid link'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http(s) links are allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error('Host not found');
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error('Links into private networks are not allowed');
  return u;
}
app.get('/api/image-proxy', async (req, res) => {
  try {
    let url = await assertPublicUrl(String(req.query.url || ''));
    let upstream;
    for (let hop = 0; hop < 4; hop++) { // follow redirects manually, re-checking every target
      upstream = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'fahrplan-picker/1.0', Accept: 'image/*' } });
      if (upstream.status >= 300 && upstream.status < 400 && upstream.headers.get('location')) {
        url = await assertPublicUrl(new URL(upstream.headers.get('location'), url).href);
        continue;
      }
      break;
    }
    if (!upstream.ok) throw new Error(`The link answered with HTTP ${upstream.status}`);
    const chunks = []; let size = 0;
    for await (const chunk of upstream.body) {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) throw new Error('Image is larger than 5 MB');
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    const type = imageType(buf);
    if (!type) throw new Error('The link does not point to a PNG, JPEG, WebP or GIF image');
    res.set({ 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).send(buf);
  } catch (err) {
    res.status(400).json({ error: err.name === 'TimeoutError' ? 'The link took too long to answer' : err.message });
  }
});

setupSplashes({ app, db, cleanNick, broadcast, getUser: (nick) => q.getUser.get(nick) });

const notifications = setupNotifications({
  app, db, cleanNick, dataDir: DATA_DIR,
  getSchedule: () => schedule,
  getUser: (nick) => q.getUser.get(nick),
});
setupCrew({
  app, db, cleanNick, broadcast, now,
  getUser: (nick) => q.getUser.get(nick),
  pushTo: notifications.pushTo,
  timeZone: () => schedule.conference?.timeZone || 'Europe/Berlin',
  getDays: () => schedule.conference?.days || [],
});
setupMedia({
  app, db, cleanNick, broadcast, now,
  getUser: (nick) => q.getUser.get(nick),
  pushTo: notifications.pushTo,
  getEvent: (id) => schedule.events.find((e) => e.id === id),
  getAcronym: () => schedule.conference?.acronym || '',
});
setupGroups({
  app, db, cleanNick, broadcast, now,
  getUser: (nick) => q.getUser.get(nick),
  pushTo: notifications.pushTo,
  getEvent: (id) => schedule.events.find((e) => e.id === id),
});

app.get('/healthz', (_req, res) => res.json({ ok: true, events: schedule.events.length }));

await loadSchedule();
if (!SCHEDULE_FILE && REFRESH_MINUTES > 0) setInterval(loadSchedule, REFRESH_MINUTES * 60000);
app.listen(PORT, () => console.log(`Fahrplan picker on http://localhost:${PORT}`));

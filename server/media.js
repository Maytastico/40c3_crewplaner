// "Watch later": people mark talks; the server searches media.ccc.de by title until the recording is online,
// then tells everyone who wanted it (push + live event → Clippy).
const API = (process.env.MEDIA_API_BASE || 'https://api.media.ccc.de').replace(/\/$/, '');
const CHECK_MINUTES = Number(process.env.MEDIA_CHECK_MINUTES || 20);
const MAX_PER_ROUND = 25;

/** "The State of Digital Rights – 2026!" → "the state of digital rights 2026" */
export const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Pick the media.ccc.de entry for a Fahrplan talk out of the search results. Same-named talks exist every year
 * (e.g. "Infrastructure Review"), so a title match must also be from this congress. Only entries with a video count.
 */
export function findMatch(results, ev, acronym) {
  // a listed entry without any video file isn't released yet; if the API leaves out `recordings`, trust the entry
  const hasVideo = (r) => !!r.frontend_link && (!Array.isArray(r.recordings) || r.recordings.some((x) => String(x.mime_type || '').startsWith('video/')));
  const acr = String(acronym || '').toLowerCase();
  const sameConf = (r) => !acr || String(r.conference_url || '').toLowerCase().endsWith('/' + acr) || String(r.slug || '').toLowerCase().startsWith(acr + '-');
  const byGuid = results.find((r) => r.guid && r.guid === ev.id);
  if (byGuid && hasVideo(byGuid)) return byGuid;
  return results.find((r) => norm(r.title) === norm(ev.title) && sameConf(r) && hasVideo(r)) || null;
}

export function setupMedia({ app, db, getUser, cleanNick, broadcast, pushTo, now, getEvent, getAcronym }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS watch_later (
      nick TEXT NOT NULL COLLATE NOCASE,
      event_id TEXT NOT NULL,
      added_at TEXT NOT NULL,
      PRIMARY KEY (nick, event_id)
    );
    CREATE TABLE IF NOT EXISTS media (
      event_id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      thumb TEXT,
      media_title TEXT,
      found_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_checks (
      event_id TEXT PRIMARY KEY,
      last_checked TEXT NOT NULL,
      tries INTEGER NOT NULL DEFAULT 0
    );
  `);
  const q = {
    mine: db.prepare(`SELECT w.event_id AS eventId, w.added_at AS addedAt, m.url, m.thumb, m.found_at AS foundAt
      FROM watch_later w LEFT JOIN media m ON m.event_id = w.event_id WHERE w.nick = ? ORDER BY w.added_at`),
    add: db.prepare('INSERT OR IGNORE INTO watch_later (nick, event_id, added_at) VALUES (?, ?, ?)'),
    remove: db.prepare('DELETE FROM watch_later WHERE nick = ? AND event_id = ?'),
    allMedia: db.prepare('SELECT event_id AS eventId, url, thumb, found_at AS foundAt FROM media'),
    getMedia: db.prepare('SELECT * FROM media WHERE event_id = ?'),
    putMedia: db.prepare('INSERT OR REPLACE INTO media (event_id, url, thumb, media_title, found_at) VALUES (?, ?, ?, ?, ?)'),
    wanted: db.prepare('SELECT DISTINCT event_id AS id FROM watch_later WHERE event_id NOT IN (SELECT event_id FROM media)'),
    watchers: db.prepare('SELECT nick FROM watch_later WHERE event_id = ?'),
    getCheck: db.prepare('SELECT * FROM media_checks WHERE event_id = ?'),
    putCheck: db.prepare(`INSERT INTO media_checks (event_id, last_checked, tries) VALUES (?, ?, 1)
      ON CONFLICT (event_id) DO UPDATE SET last_checked = excluded.last_checked, tries = tries + 1`),
  };
  const iso = () => new Date(now()).toISOString();
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  /** Search media.ccc.de for one talk; store + announce when found. Returns the media row or null. */
  async function check(ev) {
    q.putCheck.run(ev.id, iso());
    const url = `${API}/public/events/search?q=${encodeURIComponent(ev.title.slice(0, 100))}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'fahrplan-picker/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const hit = findMatch(data.events || [], ev, getAcronym());
    if (!hit) return null;
    const foundAt = iso();
    q.putMedia.run(ev.id, hit.frontend_link, hit.thumb_url || null, hit.title, foundAt);
    console.log(`[media] found “${ev.title}” → ${hit.frontend_link}`);
    broadcast('media', { eventId: ev.id, title: ev.title, url: hit.frontend_link, thumb: hit.thumb_url || null, foundAt });
    const watchers = q.watchers.all(ev.id).map((r) => r.nick);
    await pushTo((sub) => watchers.some((n) => same(n, sub.nick)), {
      title: `📺 Now on media.ccc.de: ${ev.title}`, body: 'The recording you wanted to watch later is online – tap to watch.',
      tag: `media-${ev.id}`, url: hit.frontend_link,
    }, `media:${ev.id}`);
    return q.getMedia.get(ev.id);
  }

  /** Recordings usually appear within hours after a talk: check often at first, then back off. */
  function due(ev) {
    const t = now();
    if (Date.parse(ev.end) > t) return false; // not over yet
    const c = q.getCheck.get(ev.id);
    if (!c) return true;
    const age = t - Date.parse(ev.end);
    const every = age < 2 * 86400000 ? CHECK_MINUTES : age < 14 * 86400000 ? 120 : 720; // minutes
    return t - Date.parse(c.last_checked) >= every * 60000;
  }

  let running = false;
  async function round() {
    if (running) return;
    running = true;
    try {
      const todo = q.wanted.all().map((r) => getEvent(r.id)).filter(Boolean).filter(due).slice(0, MAX_PER_ROUND);
      for (const ev of todo) {
        await check(ev).catch((e) => console.warn(`[media] search for “${ev.title}” failed: ${e.message}`));
        await new Promise((r) => setTimeout(r, 1500)); // be gentle with media.ccc.de
      }
    } finally { running = false; }
  }
  setInterval(() => round().catch(() => {}), 60000); // the per-talk intervals above decide what is actually checked
  setTimeout(() => round().catch(() => {}), 8000);

  // ---------- http ----------
  app.get('/api/media', (_req, res) => res.json(q.allMedia.all()));

  app.get('/api/watch', (req, res) => {
    const user = getUser(cleanNick(req.query.nick) ?? '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    res.json(q.mine.all(user.nick));
  });

  app.put('/api/watch', async (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const ev = getEvent(String(req.body?.eventId || ''));
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!ev) return res.status(404).json({ error: 'Unknown talk' });
    const on = req.body?.on !== false;
    if (on) q.add.run(user.nick, ev.id, iso()); else q.remove.run(user.nick, ev.id);
    const media = q.getMedia.get(ev.id);
    res.json({ ok: true, on, media: media ? { url: media.url, thumb: media.thumb, foundAt: media.found_at } : null });
    // talk already over and not found yet → look right away (if we haven't just done so)
    if (on && !media && due(ev)) check(ev).catch((e) => console.warn(`[media] search for “${ev.title}” failed: ${e.message}`));
  });
}

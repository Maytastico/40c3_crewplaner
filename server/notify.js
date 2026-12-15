// Notifications: Web Push to every device a user enabled, a few minutes before their next talk.
// The payload carries the room, where it is and an estimated walking time from the user's previous talk.
import webpush from 'web-push';
import fs from 'node:fs';
import path from 'node:path';

const STATUSES_DEFAULT = ['going'];

/** Server clock. TIME_TRAVEL_MS shifts it (debugging only: e.g. pretend it is Congress day 1). */
export const now = () => Date.now() + (Number(process.env.TIME_TRAVEL_MS) || 0);

// ---------- walking time estimate ----------
function parseLocation(loc) {
  const s = String(loc || '');
  const hall = s.match(/\b(?:hall|halle|saal)\s*([a-z])\s*(\d+)?/i);
  const floor = s.match(/(\d+)\s*(?:st|nd|rd|th|\.)?\s*(?:floor|og|etage|stock)/i);
  const conf = s.match(/\bconference\s*([a-z0-9]+)/i);
  return {
    wing: hall ? hall[1].toUpperCase() : conf ? 'CONF' : null,
    floor: floor ? Number(floor[1]) : 0,
  };
}

/**
 * Minutes to walk from room A to room B. Overrides from /data/walking-times.json win
 * ({"access|fork": 4, ...}, either order). Otherwise a rough estimate from the hall names:
 * same room 0, same wing 3, other wing 6, +1 per floor. null = unknown.
 */
export function walkingMinutes(from, to, overrides = {}) {
  if (!from || !to) return null;
  if (from.room === to.room) return 0;
  const key1 = `${from.room}|${to.room}`, key2 = `${to.room}|${from.room}`;
  if (overrides[key1] != null) return overrides[key1];
  if (overrides[key2] != null) return overrides[key2];
  const a = parseLocation(from.location), b = parseLocation(to.location);
  if (!a.wing || !b.wing) return null;
  return (a.wing === b.wing ? 3 : 6) + Math.abs(a.floor - b.floor);
}

export function setupNotifications({ app, db, getSchedule, getUser, cleanNick, dataDir, leadDefault = 5 }) {
  // ---------- VAPID keys (generated once, kept in the data volume) ----------
  const keyFile = path.join(dataDir, 'vapid.json');
  let vapid;
  try { vapid = JSON.parse(fs.readFileSync(keyFile, 'utf8')); } catch {
    vapid = webpush.generateVAPIDKeys();
    fs.writeFileSync(keyFile, JSON.stringify(vapid), { mode: 0o600 });
    console.log('[push] generated new VAPID keys');
  }
  const contact = process.env.VAPID_SUBJECT || (process.env.ACME_EMAIL ? `mailto:${process.env.ACME_EMAIL}` : 'mailto:fahrplan-picker@example.org');
  webpush.setVapidDetails(contact, vapid.publicKey, vapid.privateKey);

  const walkFile = path.join(dataDir, 'walking-times.json');
  const overrides = () => { try { return JSON.parse(fs.readFileSync(walkFile, 'utf8')); } catch { return {}; } };

  db.exec(`
    CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY,
      nick TEXT NOT NULL COLLATE NOCASE,
      keys TEXT NOT NULL,
      lead INTEGER NOT NULL DEFAULT 5,
      statuses TEXT NOT NULL DEFAULT 'going',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS push_sent (
      endpoint TEXT NOT NULL,
      event_id TEXT NOT NULL,
      sent_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (endpoint, event_id)
    );
  `);
  // added later: does this device want Clippy's daily questions as push? (existing rows default to yes)
  if (!db.prepare('PRAGMA table_info(push_subs)').all().some((c) => c.name === 'asks')) {
    db.exec('ALTER TABLE push_subs ADD COLUMN asks INTEGER NOT NULL DEFAULT 1');
  }
  const q = {
    upsert: db.prepare(`INSERT INTO push_subs (endpoint, nick, keys, lead, statuses, asks) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (endpoint) DO UPDATE SET nick = excluded.nick, keys = excluded.keys, lead = excluded.lead,
      statuses = excluded.statuses, asks = excluded.asks`),
    remove: db.prepare('DELETE FROM push_subs WHERE endpoint = ?'),
    get: db.prepare('SELECT * FROM push_subs WHERE endpoint = ?'),
    all: db.prepare('SELECT * FROM push_subs'),
    picks: db.prepare('SELECT event_id AS eventId, status FROM votes WHERE nick = ?'),
    wasSent: db.prepare('SELECT 1 FROM push_sent WHERE endpoint = ? AND event_id = ?'),
    markSent: db.prepare('INSERT OR IGNORE INTO push_sent (endpoint, event_id) VALUES (?, ?)'),
    goingOf: db.prepare("SELECT v.nick FROM votes v WHERE v.event_id = ? AND v.status = 'going' AND v.nick <> ? COLLATE NOCASE"),
  };

  /** Everything the notification and the "next up" card show. */
  function nextInfo(nick, { eventId = null, statuses = STATUSES_DEFAULT, at = now() } = {}) {
    const events = getSchedule().events;
    const byId = new Map(events.map((e) => [e.id, e]));
    const picks = q.picks.all(nick);
    const mine = picks.filter((p) => statuses.includes(p.status)).map((p) => byId.get(p.eventId)).filter(Boolean)
      .sort((a, b) => a.start.localeCompare(b.start));
    const ev = eventId ? byId.get(eventId) : mine.find((e) => Date.parse(e.start) > at - 60000);
    if (!ev) return null;
    // where you come from: the latest of your picks that ends before (or overlaps the start of) this one
    const before = mine.filter((e) => e.id !== ev.id && e.start < ev.start && Date.parse(e.end) > Date.parse(ev.start) - 3 * 3600000).pop() || null;
    const after = mine.find((e) => e.start > ev.start) || null;
    return {
      now: new Date(at).toISOString(),
      event: ev,
      startsInMin: Math.round((Date.parse(ev.start) - at) / 60000),
      from: before ? { id: before.id, title: before.title, room: before.room, location: before.location } : null,
      walkMin: before ? walkingMinutes(before, ev, overrides()) : null,
      myStatus: picks.find((p) => p.eventId === ev.id)?.status || null,
      friendsGoing: q.goingOf.all(ev.id, nick).map((r) => r.nick),
      after: after ? { id: after.id, title: after.title, start: after.start, room: after.room } : null,
    };
  }

  const clock = (iso) => new Date(iso).toLocaleTimeString('de-DE',
    { hour: '2-digit', minute: '2-digit', timeZone: getSchedule().conference?.timeZone || 'Europe/Berlin' });

  function payloadFor(info, { test = false } = {}) {
    const e = info.event;
    const mins = info.startsInMin;
    const when = mins > 1 ? `in ${mins} min` : mins >= 0 ? 'now' : 'started';
    const place = e.location ? `${e.room} (${e.location})` : e.room;
    let walk = '';
    if (info.walkMin === 0) walk = ' · same room, stay seated';
    else if (info.walkMin != null) walk = ` · 🚶 ~${info.walkMin} min from ${info.from.room}`;
    return JSON.stringify({
      title: `${test ? '🔔 Test: ' : ''}${when[0].toUpperCase() + when.slice(1)}: ${e.title}`,
      body: `🕑 ${clock(e.start)} · 📍 ${place}${walk}`,
      tag: `next-${e.id}`,
      eventId: e.id,
      url: `/?next=${encodeURIComponent(e.id)}`,
    });
  }

  async function send(sub, payload) {
    if (process.env.PUSH_DRY_RUN) { console.log(`[push:dry-run] → ${sub.nick}: ${payload}`); return true; }
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: JSON.parse(sub.keys) }, payload, { TTL: 600, urgency: 'high' });
      return true;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { q.remove.run(sub.endpoint); console.log(`[push] removed expired subscription of ${sub.nick}`); }
      else console.warn(`[push] send to ${sub.nick} failed: ${err.statusCode || ''} ${err.message}`);
      return false;
    }
  }

  // ---------- scheduler: every 30 s, notify `lead` minutes before each picked talk ----------
  async function tick() {
    const at = now();
    const byId = new Map(getSchedule().events.map((e) => [e.id, e]));
    for (const sub of q.all.all()) {
      const statuses = sub.statuses.split(',');
      const soon = q.picks.all(sub.nick)
        .filter((p) => statuses.includes(p.status))
        .map((p) => byId.get(p.eventId)).filter(Boolean)
        .filter((e) => { const t = Date.parse(e.start) - at; return t <= (sub.lead + 30) * 60000 && t > -2 * 60000; })
        .filter((e) => !q.wasSent.get(sub.endpoint, e.id));
      for (const e of soon) {
        const info = nextInfo(sub.nick, { eventId: e.id, statuses, at });
        // remind `lead` minutes before – or earlier if the walk from the previous talk takes longer
        const leadMin = Math.max(sub.lead, (info.walkMin ?? 0) + 1);
        if (Date.parse(e.start) - at > leadMin * 60000) continue;
        q.markSent.run(sub.endpoint, e.id); // mark first, so a slow push never gets sent twice
        await send(sub, payloadFor(info));
      }
    }
  }
  setInterval(() => tick().catch((e) => console.error('[push] tick failed', e)), 30000);
  setTimeout(() => tick().catch(() => {}), 3000);

  // ---------- http ----------
  app.get('/api/push/key', (_req, res) => res.json({ publicKey: vapid.publicKey }));

  app.post('/api/push/subscribe', (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const sub = req.body?.subscription;
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return res.status(400).json({ error: 'Invalid subscription' });
    const lead = Math.min(60, Math.max(1, Number(req.body.lead) || leadDefault));
    const statuses = req.body.includeThinking ? 'going,thinking' : 'going';
    const asks = req.body.asks === false ? 0 : 1;
    q.upsert.run(sub.endpoint, user.nick, JSON.stringify({ p256dh: sub.keys.p256dh, auth: sub.keys.auth }), lead, statuses, asks);
    res.json({ ok: true, lead, statuses, asks: !!asks });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    q.remove.run(String(req.body?.endpoint || ''));
    res.json({ ok: true });
  });

  app.post('/api/push/test', async (req, res) => {
    const sub = q.get.get(String(req.body?.endpoint || ''));
    if (!sub) return res.status(404).json({ error: 'This device is not subscribed' });
    const statuses = sub.statuses.split(',');
    const info = nextInfo(sub.nick, { statuses });
    const payload = info ? payloadFor(info, { test: true })
      : JSON.stringify({ title: '🔔 Test notification', body: 'Notifications work! Mark talks as “Going” to be reminded.', tag: 'test', url: '/' });
    const ok = await send(sub, payload);
    res.status(ok ? 200 : 502).json(ok ? { ok: true } : { error: 'The push service did not accept the message' });
  });

  app.get('/api/next', (req, res) => {
    const user = getUser(cleanNick(req.query.nick) ?? '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    const statuses = req.query.thinking === '1' ? ['going', 'thinking'] : STATUSES_DEFAULT;
    res.json(nextInfo(user.nick, { eventId: req.query.event ? String(req.query.event) : null, statuses }) ?? { event: null, now: new Date(now()).toISOString() });
  });

  /**
   * Push to every subscribed device whose subscription passes `filter(sub)` (sub has nick and lead).
   * With `dedupeKey` each device gets that message at most once (survives restarts).
   */
  async function pushTo(filter, payload, dedupeKey = null) {
    for (const sub of q.all.all()) {
      if (!filter(sub)) continue;
      if (dedupeKey) {
        if (q.wasSent.get(sub.endpoint, dedupeKey)) continue;
        q.markSent.run(sub.endpoint, dedupeKey);
      }
      await send(sub, JSON.stringify(payload));
    }
  }

  return { tick, nextInfo, pushTo };
}

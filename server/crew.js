// Crew features: everyone's plans for the day ("status") and self-organised crew events others can join.
// Changes are broadcast live (SSE) and pushed to the other people's devices.
const LIMITS = { food: 140, booths: 200, evening: 140, note: 200, title: 80, location: 80, description: 300 };

export function setupCrew({ app, db, getUser, cleanNick, broadcast, pushTo, now, timeZone, getDays }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS statuses (
      nick TEXT NOT NULL COLLATE NOCASE,
      day TEXT NOT NULL,
      food TEXT NOT NULL DEFAULT '', booths TEXT NOT NULL DEFAULT '', evening TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (nick, day)
    );
    CREATE TABLE IF NOT EXISTS ask_prefs (
      nick TEXT PRIMARY KEY COLLATE NOCASE,
      prefs TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meetups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
      start TEXT NOT NULL, end TEXT NOT NULL,
      created_by TEXT NOT NULL COLLATE NOCASE,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meetup_members (
      meetup_id INTEGER NOT NULL REFERENCES meetups(id) ON DELETE CASCADE,
      nick TEXT NOT NULL COLLATE NOCASE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (meetup_id, nick)
    );
  `);
  const q = {
    statusesOf: db.prepare('SELECT nick, day, food, booths, evening, note, updated_at AS updatedAt FROM statuses WHERE day = ? ORDER BY updated_at DESC'),
    getStatus: db.prepare('SELECT * FROM statuses WHERE nick = ? AND day = ?'),
    putStatus: db.prepare(`INSERT INTO statuses (nick, day, food, booths, evening, note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (nick, day) DO UPDATE SET food = excluded.food, booths = excluded.booths, evening = excluded.evening,
      note = excluded.note, updated_at = excluded.updated_at`),
    meetups: db.prepare('SELECT * FROM meetups WHERE end > ? ORDER BY start'),
    members: db.prepare('SELECT meetup_id AS id, nick FROM meetup_members ORDER BY joined_at'),
    getMeetup: db.prepare('SELECT * FROM meetups WHERE id = ?'),
    addMeetup: db.prepare('INSERT INTO meetups (title, location, description, start, end, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    delMeetup: db.prepare('DELETE FROM meetups WHERE id = ?'),
    join: db.prepare('INSERT OR IGNORE INTO meetup_members (meetup_id, nick, joined_at) VALUES (?, ?, ?)'),
    leave: db.prepare('DELETE FROM meetup_members WHERE meetup_id = ? AND nick = ?'),
    membersOf: db.prepare('SELECT nick FROM meetup_members WHERE meetup_id = ?'),
  };
  const iso = () => new Date(now()).toISOString();
  const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const clock = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: timeZone() });
  const dayOf = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: timeZone() });
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  function meetupList() {
    const members = q.members.all();
    return q.meetups.all(new Date(now() - 30 * 60000).toISOString()).map((m) => ({
      id: m.id, title: m.title, location: m.location, description: m.description, start: m.start, end: m.end,
      createdBy: m.created_by, members: members.filter((x) => x.id === m.id).map((x) => x.nick),
    }));
  }

  app.get('/api/crew', (req, res) => {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : dayOf(now());
    res.json({ day, today: dayOf(now()), statuses: q.statusesOf.all(day), meetups: meetupList() });
  });

  // ---------- status ----------
  const lastStatusPush = new Map();
  app.put('/api/status', async (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const day = String(req.body?.day || '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return res.status(400).json({ error: 'Bad day' });
    const v = Object.fromEntries(['food', 'booths', 'evening', 'note'].map((k) => [k, clean(req.body?.[k], LIMITS[k])]));
    const before = q.getStatus.get(user.nick, day);
    q.putStatus.run(user.nick, day, v.food, v.booths, v.evening, v.note, iso());
    broadcast('crew', { event: 'status', nick: user.nick, day });
    res.json({ ok: true });

    // tell the others – only for today, only if something changed, at most every 10 minutes per person
    const changed = !before || ['food', 'booths', 'evening', 'note'].some((k) => before[k] !== v[k]);
    const quiet = Date.now() - (lastStatusPush.get(user.nick.toLowerCase()) || 0) < 10 * 60000;
    const parts = [v.food && `🍜 ${v.food}`, v.booths && `🎪 ${v.booths}`, v.evening && `🌙 ${v.evening}`, v.note && `💬 ${v.note}`].filter(Boolean);
    if (day === dayOf(now()) && changed && !quiet && parts.length) {
      lastStatusPush.set(user.nick.toLowerCase(), Date.now());
      await pushTo((sub) => !same(sub.nick, user.nick),
        { title: `🗓 ${user.nick}'s plans for today`, body: parts.join(' · '), tag: `status-${user.nick}`, url: '/?view=crew' });
    }
  });

  // ---------- crew events ----------
  app.post('/api/meetups', async (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    const title = clean(req.body?.title, LIMITS.title);
    const location = clean(req.body?.location, LIMITS.location);
    const description = clean(req.body?.description, LIMITS.description);
    const start = new Date(req.body?.start);
    const minutes = Math.min(24 * 60, Math.max(15, Number(req.body?.duration) || 60));
    if (title.length < 2) return res.status(400).json({ error: 'Please give your event a title' });
    if (Number.isNaN(start.getTime())) return res.status(400).json({ error: 'Please pick a start time' });
    if (start.getTime() < now() - 60 * 60000) return res.status(400).json({ error: 'That start time is in the past' });
    const end = new Date(start.getTime() + minutes * 60000);
    const { lastInsertRowid } = q.addMeetup.run(title, location, description, start.toISOString(), end.toISOString(), user.nick, iso());
    const id = Number(lastInsertRowid);
    q.join.run(id, user.nick, iso());
    broadcast('crew', { event: 'meetup', id, title, by: user.nick, start: start.toISOString(), location });
    res.status(201).json({ ok: true, id });
    await pushTo((sub) => !same(sub.nick, user.nick), {
      title: `📣 ${user.nick} proposes: ${title}`,
      body: `🕑 ${dayOf(start) === dayOf(now()) ? '' : start.toLocaleDateString('en-GB', { weekday: 'short', timeZone: timeZone() }) + ' '}${clock(start)}${location ? ` · 📍 ${location}` : ''} – tap to join`,
      tag: `meetup-${id}`, url: `/?view=crew&meetup=${id}`,
    });
  });

  app.post('/api/meetups/:id/join', async (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const m = q.getMeetup.get(Number(req.params.id));
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!m) return res.status(404).json({ error: 'This event does not exist (anymore)' });
    const join = req.body?.join !== false;
    if (join) q.join.run(m.id, user.nick, iso()); else q.leave.run(m.id, user.nick);
    broadcast('crew', { event: join ? 'join' : 'leave', id: m.id, nick: user.nick, title: m.title, by: m.created_by });
    res.json({ ok: true });
    if (join && !same(user.nick, m.created_by)) {
      await pushTo((sub) => same(sub.nick, m.created_by),
        { title: `🙋 ${user.nick} joins “${m.title}”`, body: `${q.membersOf.all(m.id).length} people are in now.`, tag: `meetup-${m.id}`, url: `/?view=crew&meetup=${m.id}` });
    }
  });

  app.delete('/api/meetups/:id', async (req, res) => {
    const user = getUser(cleanNick(req.query.nick) ?? '');
    const m = q.getMeetup.get(Number(req.params.id));
    if (!user || !m || !same(m.created_by, user.nick)) return res.status(403).json({ error: 'Only the organiser can cancel this event' });
    const members = q.membersOf.all(m.id).map((r) => r.nick);
    q.delMeetup.run(m.id);
    broadcast('crew', { event: 'cancel', id: m.id, title: m.title, by: m.created_by });
    res.json({ ok: true });
    await pushTo((sub) => members.some((n) => same(n, sub.nick)) && !same(sub.nick, user.nick),
      { title: `❌ “${m.title}” was cancelled`, body: `${user.nick} cancelled the crew event.`, tag: `meetup-${m.id}`, url: '/?view=crew' });
  });

  // ---------- Clippy's daily questions: configurable per person (in-app and as push) ----------
  const ASK_DEFAULTS = {
    enabled: true, push: true,
    morning: { on: true, time: '09:00' }, lunch: { on: true, time: '12:00' }, evening: { on: true, time: '17:30' },
  };
  const ASK_WINDOW = 150; // minutes a question stays "due" after its time
  const ASKS = {
    morning: { need: (s) => !s, url: '/?ask=status',
      title: (d) => `☀️ Good morning! Day ${d.index} of the congress`,
      body: 'What are you up to today? Tell the crew where you’ll eat, which assemblies & booths you visit and your plans for tonight.' },
    lunch: { need: (s) => !s?.food, url: '/?ask=status&focus=food',
      title: () => '🍜 Lunchtime!', body: 'Where are you going to eat? Let the crew know – maybe someone joins you.' },
    evening: { need: (s) => !s?.evening, url: '/?ask=status&focus=evening',
      title: () => '🌙 Plans for tonight?', body: 'Share your evening plans – or propose something the crew can join.' },
  };
  const getPrefs = db.prepare('SELECT prefs FROM ask_prefs WHERE nick = ?');
  const setPrefs = db.prepare('INSERT INTO ask_prefs (nick, prefs) VALUES (?, ?) ON CONFLICT (nick) DO UPDATE SET prefs = excluded.prefs');
  function prefsOf(nick) {
    let p = {};
    try { p = JSON.parse(getPrefs.get(nick)?.prefs || '{}'); } catch {}
    const out = { enabled: p.enabled ?? ASK_DEFAULTS.enabled, push: p.push ?? ASK_DEFAULTS.push };
    for (const k of Object.keys(ASKS)) out[k] = { ...ASK_DEFAULTS[k], ...(p[k] || {}) };
    return out;
  }
  const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };

  app.get('/api/asks', (req, res) => {
    const user = getUser(cleanNick(req.query.nick) ?? '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    res.json({ prefs: prefsOf(user.nick), defaults: ASK_DEFAULTS, window: ASK_WINDOW });
  });
  app.put('/api/asks', (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const p = req.body?.prefs || {};
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    const clean = { enabled: p.enabled !== false, push: p.push !== false };
    for (const k of Object.keys(ASKS)) {
      const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(p[k]?.time || '') ? p[k].time : ASK_DEFAULTS[k].time;
      clean[k] = { on: p[k]?.on !== false, time };
    }
    setPrefs.run(user.nick, JSON.stringify(clean));
    res.json({ ok: true, prefs: clean });
  });

  async function askTick() {
    const t = now();
    const today = dayOf(t);
    const day = getDays().find((d) => d.date === today);
    if (!day) return;
    const [h, m] = clock(t).split(':').map(Number);
    const mins = h * 60 + m;
    const statuses = new Map(q.statusesOf.all(today).map((s) => [s.nick.toLowerCase(), s]));
    for (const [slot, a] of Object.entries(ASKS)) {
      await pushTo((sub) => {
        const p = prefsOf(sub.nick);
        const from = toMin(p[slot].time);
        return sub.asks && p.enabled && p.push && p[slot].on && mins >= from && mins < from + ASK_WINDOW
          && a.need(statuses.get(sub.nick.toLowerCase()));
      }, { title: a.title(day), body: a.body, tag: 'daily-question', url: a.url }, `ask:${today}:${slot}`);
    }
  }
  setInterval(() => askTick().catch((e) => console.error('[crew] ask failed', e)), 60000);
  setTimeout(() => askTick().catch(() => {}), 4000);

  // remind members `lead` minutes before a crew event they joined
  setInterval(async () => {
    const t = now();
    for (const m of q.meetups.all(new Date(t).toISOString())) {
      const left = Date.parse(m.start) - t;
      if (left < -2 * 60000 || left > 60 * 60000) continue;
      const members = q.membersOf.all(m.id).map((r) => r.nick);
      await pushTo((sub) => members.some((n) => same(n, sub.nick)) && left <= sub.lead * 60000, {
        title: `In ${Math.max(0, Math.round(left / 60000))} min: ${m.title}`,
        body: `${m.location ? `📍 ${m.location} · ` : ''}crew event by ${m.created_by}`,
        tag: `meetup-${m.id}`, url: `/?view=crew&meetup=${m.id}`,
      }, `meetup:${m.id}`).catch(() => {});
    }
  }, 30000);
}

// Groups for a talk: one group per Fahrplan event, with members, a chat and shared notes.
// Everything is broadcast live (SSE); pushes go to people who picked the talk (new group) and to members (chat).
const MAX_MSG = 1000;
const MAX_NOTE = 2000;

export function setupGroups({ app, db, getUser, cleanNick, broadcast, pushTo, now, getEvent }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      created_by TEXT NOT NULL COLLATE NOCASE,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS group_members (
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      nick TEXT NOT NULL COLLATE NOCASE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, nick)
    );
    CREATE TABLE IF NOT EXISTS group_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      nick TEXT NOT NULL COLLATE NOCASE,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS group_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      nick TEXT NOT NULL COLLATE NOCASE,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  const q = {
    list: db.prepare(`SELECT g.id, g.event_id AS eventId, g.created_by AS createdBy, g.created_at AS createdAt,
        (SELECT COUNT(*) FROM group_messages m WHERE m.group_id = g.id) AS messages,
        (SELECT MAX(id) FROM group_messages m WHERE m.group_id = g.id) AS lastMessageId,
        (SELECT COUNT(*) FROM group_notes n WHERE n.group_id = g.id) AS notes
      FROM groups g ORDER BY g.created_at`),
    members: db.prepare('SELECT group_id AS id, nick FROM group_members ORDER BY joined_at'),
    membersOf: db.prepare('SELECT nick FROM group_members WHERE group_id = ? ORDER BY joined_at'),
    get: db.prepare('SELECT * FROM groups WHERE id = ?'),
    byEvent: db.prepare('SELECT * FROM groups WHERE event_id = ?'),
    create: db.prepare('INSERT INTO groups (event_id, created_by, created_at) VALUES (?, ?, ?)'),
    join: db.prepare('INSERT OR IGNORE INTO group_members (group_id, nick, joined_at) VALUES (?, ?, ?)'),
    leave: db.prepare('DELETE FROM group_members WHERE group_id = ? AND nick = ?'),
    isMember: db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND nick = ?'),
    messages: db.prepare('SELECT id, nick, text, created_at AS createdAt FROM group_messages WHERE group_id = ? ORDER BY id DESC LIMIT 300'),
    addMessage: db.prepare('INSERT INTO group_messages (group_id, nick, text, created_at) VALUES (?, ?, ?, ?)'),
    notes: db.prepare('SELECT id, nick, text, created_at AS createdAt, updated_at AS updatedAt FROM group_notes WHERE group_id = ? ORDER BY id'),
    getNote: db.prepare('SELECT * FROM group_notes WHERE id = ? AND group_id = ?'),
    addNote: db.prepare('INSERT INTO group_notes (group_id, nick, text, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'),
    editNote: db.prepare('UPDATE group_notes SET text = ?, updated_at = ? WHERE id = ?'),
    delNote: db.prepare('DELETE FROM group_notes WHERE id = ?'),
    pickers: db.prepare("SELECT nick FROM votes WHERE event_id = ? AND status IN ('going', 'thinking')"),
  };
  const iso = () => new Date(now()).toISOString();
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);

  const summary = () => {
    const members = q.members.all();
    return q.list.all().map((g) => ({ ...g, members: members.filter((m) => m.id === g.id).map((m) => m.nick) }));
  };
  // shared guards: valid user + existing group (+ membership)
  function ctx(req, res, { member = false } = {}) {
    const user = getUser(cleanNick(req.body?.nick ?? req.query.nick) ?? '');
    const g = q.get.get(Number(req.params.id));
    if (!user) { res.status(400).json({ error: 'Unknown nickname' }); return null; }
    if (!g) { res.status(404).json({ error: 'This group does not exist' }); return null; }
    if (member && !q.isMember.get(g.id, user.nick)) { res.status(403).json({ error: 'Join the group first' }); return null; }
    return { user, g, ev: getEvent(g.event_id) };
  }

  app.get('/api/groups', (_req, res) => res.json(summary()));

  app.post('/api/groups', async (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const eventId = String(req.body?.eventId || '');
    const ev = getEvent(eventId);
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!ev) return res.status(404).json({ error: 'Unknown talk' });
    const existing = q.byEvent.get(eventId);
    if (existing) { q.join.run(existing.id, user.nick, iso()); return res.json({ ok: true, id: existing.id, existed: true }); }
    const id = Number(q.create.run(eventId, user.nick, iso()).lastInsertRowid);
    q.join.run(id, user.nick, iso());
    broadcast('groups', { event: 'created', id, eventId, by: user.nick, title: ev.title });
    res.status(201).json({ ok: true, id });
    // everyone who picked this talk hears about it
    const pickers = q.pickers.all(eventId).map((r) => r.nick).filter((n) => !same(n, user.nick));
    await pushTo((sub) => pickers.some((n) => same(n, sub.nick)), {
      title: `👥 ${user.nick} started a group for “${ev.title}”`,
      body: 'Chat and shared notes for the talk – tap to join.', tag: `group-${id}`, url: `/?group=${id}`,
    });
  });

  app.get('/api/groups/:id', (req, res) => {
    const c = ctx(req, res); if (!c) return;
    res.json({
      id: c.g.id, eventId: c.g.event_id, createdBy: c.g.created_by, createdAt: c.g.created_at,
      members: q.membersOf.all(c.g.id).map((r) => r.nick),
      messages: q.messages.all(c.g.id).reverse(), notes: q.notes.all(c.g.id),
    });
  });

  app.post('/api/groups/:id/join', (req, res) => {
    const c = ctx(req, res); if (!c) return;
    const join = req.body?.join !== false;
    if (join) q.join.run(c.g.id, c.user.nick, iso()); else q.leave.run(c.g.id, c.user.nick);
    broadcast('groups', { event: join ? 'join' : 'leave', id: c.g.id, eventId: c.g.event_id, nick: c.user.nick, title: c.ev?.title });
    res.json({ ok: true });
  });

  // chat: pushes to the other members, at most one per member and group every 5 minutes
  const lastChatPush = new Map();
  app.post('/api/groups/:id/messages', async (req, res) => {
    const c = ctx(req, res, { member: true }); if (!c) return;
    const text = clean(req.body?.text, MAX_MSG);
    if (!text) return res.status(400).json({ error: 'Empty message' });
    const createdAt = iso();
    const id = Number(q.addMessage.run(c.g.id, c.user.nick, text, createdAt).lastInsertRowid);
    const message = { id, nick: c.user.nick, text, createdAt };
    broadcast('groups', { event: 'message', id: c.g.id, eventId: c.g.event_id, title: c.ev?.title, message });
    res.status(201).json({ ok: true, message });
    const members = q.membersOf.all(c.g.id).map((r) => r.nick).filter((n) => !same(n, c.user.nick));
    const due = members.filter((n) => Date.now() - (lastChatPush.get(`${c.g.id}:${n.toLowerCase()}`) || 0) > 5 * 60000);
    due.forEach((n) => lastChatPush.set(`${c.g.id}:${n.toLowerCase()}`, Date.now()));
    await pushTo((sub) => due.some((n) => same(n, sub.nick)), {
      title: `💬 ${c.user.nick} in “${c.ev?.title || 'group'}”`, body: text.slice(0, 140), tag: `group-${c.g.id}`, url: `/?group=${c.g.id}`,
    });
  });

  // shared notes: every member can add; authors edit/delete their own
  app.post('/api/groups/:id/notes', (req, res) => {
    const c = ctx(req, res, { member: true }); if (!c) return;
    const text = clean(req.body?.text, MAX_NOTE);
    if (!text) return res.status(400).json({ error: 'Empty note' });
    const t = iso();
    const id = Number(q.addNote.run(c.g.id, c.user.nick, text, t, t).lastInsertRowid);
    broadcast('groups', { event: 'note', id: c.g.id, eventId: c.g.event_id, nick: c.user.nick, title: c.ev?.title });
    res.status(201).json({ ok: true, id });
  });
  app.put('/api/groups/:id/notes/:noteId', (req, res) => {
    const c = ctx(req, res, { member: true }); if (!c) return;
    const n = q.getNote.get(Number(req.params.noteId), c.g.id);
    if (!n || !same(n.nick, c.user.nick)) return res.status(403).json({ error: 'You can only edit your own notes' });
    const text = clean(req.body?.text, MAX_NOTE);
    if (!text) return res.status(400).json({ error: 'Empty note' });
    q.editNote.run(text, iso(), n.id);
    broadcast('groups', { event: 'note', id: c.g.id, eventId: c.g.event_id, nick: c.user.nick });
    res.json({ ok: true });
  });
  app.delete('/api/groups/:id/notes/:noteId', (req, res) => {
    const c = ctx(req, res, { member: true }); if (!c) return;
    const n = q.getNote.get(Number(req.params.noteId), c.g.id);
    if (!n || !same(n.nick, c.user.nick)) return res.status(403).json({ error: 'You can only delete your own notes' });
    q.delNote.run(n.id);
    broadcast('groups', { event: 'note', id: c.g.id, eventId: c.g.event_id, nick: c.user.nick });
    res.json({ ok: true });
  });
}

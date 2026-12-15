// Minecraft-style splash texts. Anyone can suggest one; once enough *other* people voted 👍 it joins the rotation.
const SEED = ['Hack The World', 'Trans Rights', '40c3 ftw.', 'kirby loves you', 'Hackers will be Hackers'];
const MAX_LEN = 40;
const MAX_PENDING_PER_USER = 5;

export function setupSplashes({ app, db, getUser, cleanNick, broadcast }) {
  // net 👍 needed (👍 minus 👎, author excluded). Capped by the number of other users, so tiny groups still work.
  const needed = () => {
    const want = Math.max(1, Number(process.env.SPLASH_VOTES_NEEDED) || 2);
    const others = db.prepare('SELECT COUNT(*) AS n FROM users').get().n - 1;
    return Math.max(1, Math.min(want, others));
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS splashes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL UNIQUE COLLATE NOCASE,
      author TEXT NOT NULL COLLATE NOCASE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      decided_at TEXT
    );
    CREATE TABLE IF NOT EXISTS splash_votes (
      splash_id INTEGER NOT NULL REFERENCES splashes(id) ON DELETE CASCADE,
      nick TEXT NOT NULL COLLATE NOCASE,
      vote INTEGER NOT NULL CHECK (vote IN (-1, 1)),
      PRIMARY KEY (splash_id, nick)
    );
  `);
  const seed = db.prepare("INSERT OR IGNORE INTO splashes (text, author, status, decided_at) VALUES (?, 'May', 'approved', datetime('now'))");
  if (!db.prepare('SELECT COUNT(*) AS n FROM splashes').get().n) for (const t of SEED) seed.run(t);

  const q = {
    list: db.prepare(`SELECT s.id, s.text, s.author, s.status, s.created_at AS createdAt,
        COALESCE(SUM(CASE WHEN v.vote = 1 THEN 1 END), 0) AS up,
        COALESCE(SUM(CASE WHEN v.vote = -1 THEN 1 END), 0) AS down
      FROM splashes s LEFT JOIN splash_votes v ON v.splash_id = s.id
      WHERE s.status <> 'rejected' GROUP BY s.id ORDER BY s.status DESC, s.created_at DESC`),
    votes: db.prepare("SELECT v.splash_id AS id, v.nick, v.vote FROM splash_votes v JOIN splashes s ON s.id = v.splash_id WHERE s.status = 'pending'"),
    get: db.prepare('SELECT * FROM splashes WHERE id = ?'),
    add: db.prepare('INSERT INTO splashes (text, author) VALUES (?, ?)'),
    pendingOf: db.prepare("SELECT COUNT(*) AS n FROM splashes WHERE author = ? AND status = 'pending'"),
    vote: db.prepare(`INSERT INTO splash_votes (splash_id, nick, vote) VALUES (?, ?, ?)
      ON CONFLICT (splash_id, nick) DO UPDATE SET vote = excluded.vote`),
    unvote: db.prepare('DELETE FROM splash_votes WHERE splash_id = ? AND nick = ?'),
    tally: db.prepare('SELECT COALESCE(SUM(vote), 0) AS net FROM splash_votes WHERE splash_id = ?'),
    decide: db.prepare("UPDATE splashes SET status = ?, decided_at = datetime('now') WHERE id = ?"),
    remove: db.prepare('DELETE FROM splashes WHERE id = ?'),
  };

  const cleanText = (t) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();

  app.get('/api/splashes', (_req, res) => res.json({ needed: needed(), splashes: q.list.all(), votes: q.votes.all() }));

  app.post('/api/splashes', (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    const text = cleanText(req.body?.text);
    if (text.length < 2 || text.length > MAX_LEN) return res.status(400).json({ error: `Splash texts need 2–${MAX_LEN} characters` });
    if (q.pendingOf.get(user.nick).n >= MAX_PENDING_PER_USER) return res.status(429).json({ error: `You already have ${MAX_PENDING_PER_USER} suggestions waiting for votes` });
    try {
      const { lastInsertRowid } = q.add.run(text, user.nick);
      broadcast('splashes', { event: 'suggested', id: Number(lastInsertRowid), author: user.nick, text });
      res.status(201).json({ ok: true, id: Number(lastInsertRowid) });
    } catch (e) {
      if (/UNIQUE/.test(e.message)) {
        const prev = db.prepare('SELECT status FROM splashes WHERE text = ?').get(text);
        const why = { approved: 'That splash is already in the rotation', pending: 'That splash is already waiting for votes', rejected: 'That splash was voted down already' };
        return res.status(409).json({ error: why[prev?.status] || 'That splash already exists' });
      }
      throw e;
    }
  });

  app.post('/api/splashes/:id/vote', (req, res) => {
    const user = getUser(cleanNick(req.body?.nick) ?? '');
    const s = q.get.get(Number(req.params.id));
    const vote = Number(req.body?.vote);
    if (!user) return res.status(400).json({ error: 'Unknown nickname' });
    if (!s || s.status !== 'pending') return res.status(404).json({ error: 'This suggestion is not open for votes' });
    if (s.author.toLowerCase() === user.nick.toLowerCase()) return res.status(400).json({ error: 'You can’t vote for your own suggestion' });
    if (![1, -1, 0].includes(vote)) return res.status(400).json({ error: 'Bad vote' });
    if (vote === 0) q.unvote.run(s.id, user.nick); else q.vote.run(s.id, user.nick, vote);

    const net = q.tally.get(s.id).net, need = needed();
    let event = 'voted';
    if (net >= need) { q.decide.run('approved', s.id); event = 'approved'; }
    else if (net <= -need) { q.decide.run('rejected', s.id); event = 'rejected'; }
    broadcast('splashes', { event, id: s.id, text: event === 'approved' ? s.text : undefined, author: s.author });
    res.json({ ok: true, status: event === 'voted' ? 'pending' : event });
  });

  // authors can withdraw their own suggestion while it's still pending
  app.delete('/api/splashes/:id', (req, res) => {
    const user = getUser(cleanNick(req.query.nick) ?? '');
    const s = q.get.get(Number(req.params.id));
    if (!user || !s || s.status !== 'pending' || s.author.toLowerCase() !== user.nick.toLowerCase()) return res.status(403).json({ error: 'Not allowed' });
    q.remove.run(s.id);
    broadcast('splashes', { event: 'withdrawn', id: s.id });
    res.json({ ok: true });
  });
}

import { createApp } from '/vendor/vue.js';

const STATUSES = [
  { key: 'going', icon: '✅', label: 'Going for sure', short: 'Going' },
  { key: 'thinking', icon: '🤔', label: 'Thinking about going', short: 'Maybe' },
  { key: 'not_going', icon: '❌', label: 'Decided not to go', short: 'Nope' },
];

const CATEGORIES = [
  { key: '', label: 'All' },
  { key: 'curated', label: 'Curated only' },
  { key: 'assembly', label: 'Assemblies only' },
  { key: 'self_organized', label: 'Self-organized sessions only' },
];
const THEMES = [
  { key: 'default', name: 'Default', desc: 'Dark, the original look',
    p: { bg: '#0f1115', bar: '#171a21', panel: '#171a21', accent: '#ff5053', chip: '#7eae83', on: '#22c3e6' } },
  { key: 'rainbow', name: 'Rainbow', desc: 'LGBTQIA+ pride',
    p: { bg: '#120f1a', bar: 'linear-gradient(90deg,#e40303,#ff8c00,#ffed00,#008026,#004dff,#750787)', panel: '#1b1726', accent: '#ff4fa3', chip: '#c79bff', on: '#ff4fa3' } },
  { key: 'trans', name: 'Trans', desc: 'Trans pride colours',
    p: { bg: '#f6fbff', bar: 'linear-gradient(180deg,#5bcefa 0 20%,#f5a9b8 20% 40%,#fff 40% 60%,#f5a9b8 60% 80%,#5bcefa 80%)', panel: '#fff', accent: '#5bcefa', chip: '#2d9fd3', on: '#f5a9b8' } },
  { key: 'rosa', name: 'Rosa', desc: 'Soft pink, light',
    p: { bg: '#fff0f6', bar: '#ffd6e8', panel: '#fff', accent: '#e3448a', chip: '#d6609a', on: '#e3448a' } },
  { key: 'metal', name: 'Metal', desc: 'Brushed steel & chrome',
    p: { bg: 'linear-gradient(180deg,#24272b,#121315)', bar: 'linear-gradient(180deg,#4a4f56,#2b2e33)', panel: 'linear-gradient(180deg,#34373c,#26292d)', accent: '#ff6a1a', chip: '#c2c8cf', on: '#d9dee3' } },
  { key: 'cyber', name: 'Cyber', desc: 'Neon synthwave grid',
    p: { bg: 'linear-gradient(180deg,#07020f,#2a0a4a)', bar: '#ff2bd6', panel: '#14062a', accent: '#00f0ff', chip: '#00f0ff', on: '#ff2bd6' } },
  { key: 'matrix', name: 'Matrix', desc: 'Green digital rain',
    p: { bg: '#000', bar: '#001f05', panel: '#000e02', accent: '#00ff41', chip: '#00c832', on: '#00ff41' } },
  { key: 'glass', name: 'iOS Glass', desc: 'Frosted glass, light',
    p: { bg: 'radial-gradient(circle at 10% 20%,#ffb3c7,transparent 60%),radial-gradient(circle at 90% 10%,#9ad0ff,transparent 60%),radial-gradient(circle at 70% 100%,#c4b5ff,transparent 60%),#eef2f8', bar: 'rgba(255,255,255,.6)', panel: 'rgba(255,255,255,.6)', accent: '#007aff', chip: '#007aff', on: '#007aff' } },
  { key: 'kirby', name: 'Kirby', desc: 'Pink, stars, Kirby cursors & runner', img: '/themes/kirby/alternate.png',
    p: { bg: '#ffeaf3', bar: 'linear-gradient(180deg,#bfe6ff,#ffd8ea)', panel: '#fff8fb', accent: '#ff4f9a', chip: '#e2508f', on: '#ff4f9a' } },
  { key: 'teto', name: 'Teto', desc: 'Teto dancing in the header, flying baguettes', img: '/themes/teto/chibi.png',
    p: { bg: 'url(/themes/teto/closeup.png) center / cover', bar: 'linear-gradient(90deg,#ff3b55,#2b2327)', panel: 'rgba(43,35,39,.9)', accent: '#ff3b55', chip: '#ff8fa3', on: '#ff3b55' } },
  { key: 'celeste', name: 'Celeste', desc: 'Mountain run at dusk, a trans shark in the sky', img: '/themes/celeste/icon.png',
    p: { bg: 'linear-gradient(180deg,#141b2e,#3a2350 55%,#b56662 85%,#f5a067)', bar: 'linear-gradient(180deg,#141b2e,#5a2b52 70%,#e08a6a)', panel: 'rgba(30,27,56,.92)', accent: '#ff7a6b', chip: '#f5a067', on: '#ff7a6b' } },
];

/** Matrix "digital rain" on a fixed canvas behind the app. */
const matrixFx = {
  raf: 0,
  start() {
    const c = document.getElementById('matrix-fx');
    if (!c || this.raf) return;
    const ctx = c.getContext('2d');
    const glyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF:・.=*+-<>¦|ｸﾘｴｲﾀｰ';
    const size = 16;
    let cols = [], last = 0;
    const resize = () => {
      c.width = innerWidth; c.height = innerHeight;
      cols = Array.from({ length: Math.ceil(c.width / size) }, () => Math.random() * -c.height / size);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
    };
    resize();
    this.onResize = resize;
    addEventListener('resize', resize);
    const draw = (t) => {
      this.raf = requestAnimationFrame(draw);
      if (t - last < 55) return; // ~18 fps is plenty and cheap
      last = t;
      ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = `${size}px monospace`;
      cols.forEach((y, i) => {
        const ch = glyphs[(Math.random() * glyphs.length) | 0];
        ctx.fillStyle = Math.random() > .975 ? '#d8ffd8' : '#00ff41';
        ctx.fillText(ch, i * size, y * size);
        cols[i] = y * size > c.height && Math.random() > .975 ? 0 : y + 1;
      });
    };
    this.raf = requestAnimationFrame(draw);
  },
  stop() {
    if (!this.raf) return;
    cancelAnimationFrame(this.raf); this.raf = 0;
    removeEventListener('resize', this.onResize);
    const c = document.getElementById('matrix-fx');
    c?.getContext('2d').clearRect(0, 0, c.width, c.height);
  },
};

/** Celeste header run: Madeline runs along the header, jumps over spikes and rocks,
 *  the mountain layers rush past while she is in the air. Tap her to jump. */
const celesteFx = {
  raf: 0,
  start() {
    if (this.raf) return;
    const S = 2;                        // pixel scale of the sprites
    const MW = 13 * S, MH = 18 * S;     // Madeline
    const SPEED = 110;                  // ground speed px/s
    const JUMP_T = 0.8, JUMP_H = 38;
    const PAR = [0.06, 0.14, 0.3, 0.55]; // mountain layers, back → front
    const OBST = [
      { cls: 'spikes', w: 17 * S, h: 6 * S },
      { cls: 'rock', w: 10 * S, h: 7 * S },
      { cls: 'spikes', w: 17 * S, h: 6 * S },
    ];
    const st = this.st = { t: 0, last: 0, objs: [], next: 260, off: [0, 0, 0, 0], boost: 1, jump: -1, frameT: 0, frame: 0 };
    const root = () => document.querySelector('header .celeste-run');
    this.onTap = (e) => { if (e.target.closest?.('.cr-madeline') && st.jump < 0) st.jump = 0; };
    document.addEventListener('pointerdown', this.onTap);
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick);
      const el = root();
      const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0);
      st.last = now;
      if (!el || !el.offsetWidth || document.hidden) return;
      const W = el.offsetWidth;
      const objsEl = el.querySelector('.cr-objs');
      const mad = el.querySelector('.cr-madeline');
      const layers = el.querySelectorAll('.cr-mtn');
      const madX = Math.max(36, Math.round(W * 0.12));

      // world moves left
      const dx = SPEED * dt;
      st.next -= dx;
      if (st.next <= 0) {
        const o = OBST[(Math.random() * OBST.length) | 0];
        const node = document.createElement('i');
        node.className = 'cr-obj ' + o.cls;
        objsEl.appendChild(node);
        const obj = { node, x: W + 10, w: o.w, h: o.h, pick: null };
        if (Math.random() < 0.45) {
          const p = document.createElement('i');
          p.className = 'cr-obj pick ' + (Math.random() < 0.6 ? 'berry' : 'crystal');
          objsEl.appendChild(p);
          obj.pick = p;
        }
        st.objs.push(obj);
        st.next = 200 + Math.random() * 260;
      }
      for (const o of st.objs) {
        o.x -= dx;
        o.node.style.transform = `translateX(${Math.round(o.x)}px)`;
        if (o.pick) o.pick.style.transform = `translateX(${Math.round(o.x + o.w / 2 - 8)}px)`;
        // auto jump just before the obstacle
        const gap = o.x - (madX + MW);
        if (st.jump < 0 && gap > 0 && gap < SPEED * 0.1) st.jump = 0;
        // collect the pickup above the obstacle
        if (o.pick && !o.pick.classList.contains('got') && st.jump > 0 && o.x < madX + MW && o.x + o.w > madX) {
          o.pick.classList.add('got');
        }
      }
      st.objs = st.objs.filter((o) => {
        if (o.x > -60) return true;
        o.node.remove(); o.pick?.remove(); return false;
      });

      // jump arc
      let y = 0;
      if (st.jump >= 0) {
        st.jump += dt / JUMP_T;
        if (st.jump >= 1) st.jump = -1;
        else y = 4 * JUMP_H * st.jump * (1 - st.jump);
      }
      // mountains fly by while she is in the air
      const target = st.jump >= 0 ? 6 : 1;
      st.boost += (target - st.boost) * Math.min(1, dt * (st.jump >= 0 ? 6 : 2.5));
      layers.forEach((l, i) => {
        st.off[i] = (st.off[i] + SPEED * PAR[i] * st.boost * dt) % 688;
        l.style.backgroundPositionX = `${-Math.round(st.off[i])}px`;
      });
      const ground = el.querySelector('.cr-ground');
      if (ground) { st.g = ((st.g || 0) + dx) % 16; ground.style.backgroundPositionX = `${-Math.round(st.g)}px`; }

      // sprite frame: two run frames, one in the air
      st.frameT += dt;
      if (st.frameT > 0.12) { st.frameT = 0; st.frame ^= 1; }
      const f = st.jump >= 0 ? 2 : st.frame;
      mad.style.backgroundPositionX = `${-f * MW}px`;
      mad.style.transform = `translate(${madX}px, ${-Math.round(y)}px)`;
    };
    this.raf = requestAnimationFrame(tick);
  },
  stop() {
    if (!this.raf) return;
    cancelAnimationFrame(this.raf); this.raf = 0;
    document.removeEventListener('pointerdown', this.onTap);
    const el = document.querySelector('header .celeste-run');
    if (el) {
      el.querySelector('.cr-objs').replaceChildren();
      el.querySelector('.cr-madeline').removeAttribute('style');
      el.querySelectorAll('.cr-mtn').forEach((l) => l.removeAttribute('style'));
    }
  },
};

const EMOJIS = ['🦄', '🐙', '🐱', '🐶', '🦊', '🐸', '🐼', '🐧', '🦉', '🐝', '🦖', '🐉', '👾', '🤖', '👽', '💀',
  '🌈', '🏳️‍🌈', '🏳️‍⚧️', '⭐', '🔥', '⚡', '💾', '🖥️', '🔐', '🛰️', '🚀', '🧪', '🎧', '🎸', '🍕', '☕',
  '🧉', '🍩', '🌸', '🍄', '🌙', '💜', '🖤', '😎', '🤓', '🥳', '😺', '🫠'];
const KIRBYS = ['walk', 'smile', 'star', 'puff', 'parasol', 'sword', 'sword2', 'cook', 'hammer', 'angel', 'paint'];
const AV_COLORS = ['#ff9cc6', '#ff5053', '#ff8c00', '#ffd23f', '#2fbf71', '#15ada3', '#5bcefa', '#3e9bf5',
  '#6e7bff', '#a46bf5', '#1f232c', '#ffffff'];
function b64ToBytes(b64) {
  const raw = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const imgCache = {};
function loadImage(src) {
  return (imgCache[src] ??= new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => { delete imgCache[src]; reject(new Error('Could not read this image')); };
    im.src = src;
  }));
}

const ASK_QUESTIONS = [
  { key: 'morning', icon: '☀️', name: 'Morning', text: 'What are you up to today?' },
  { key: 'lunch', icon: '🍜', name: 'Lunch', text: 'Where are you going to eat?' },
  { key: 'evening', icon: '🌙', name: 'Evening', text: 'Any plans for tonight?' },
];
const ASK_DEFAULTS = { enabled: true, push: true, morning: { on: true, time: '09:00' }, lunch: { on: true, time: '12:00' }, evening: { on: true, time: '17:30' } };
const ASK_WINDOW = 150; // minutes

/** What Clippy talks about (Settings → Clippy). Each message kind belongs to one topic. */
const CLIPPY_TOPICS = [
  { key: 'next', icon: '⏰', name: 'My next talk', desc: 'when it starts, room and walking time', kinds: ['next', 'soon'] },
  { key: 'picks', icon: '🎉', name: 'Same picks', desc: 'someone else picked a talk you picked', kinds: ['vote'] },
  { key: 'crew', icon: '🗓', name: 'Crew plans & events', desc: 'shared plans, proposed events, who joins', kinds: ['crew'] },
  { key: 'groups', icon: '👥', name: 'Talk groups', desc: 'new groups and who joined', kinds: ['group'] },
  { key: 'chat', icon: '💬', name: 'Group chat messages', desc: 'new messages in your groups', kinds: ['chat'] },
  { key: 'media', icon: '📺', name: 'Recordings', desc: 'a watch-later video is on media.ccc.de', kinds: ['media'] },
  { key: 'talks', icon: '🆕', name: 'New talks', desc: 'talks added to the Fahrplan', kinds: ['talk'] },
  { key: 'people', icon: '👋', name: 'New people', desc: 'someone joined the crew', kinds: ['user'] },
  { key: 'splash', icon: '✨', name: 'Splash texts', desc: 'new suggestions and accepted splashes', kinds: ['splash'] },
];
const CLIPPY_DEFAULTS = {
  show: true,        // show Clippy in the header at all
  popup: 'auto',     // 'auto' = open the bubble, 'quiet' = only a red dot, click Clippy to read
  closeAfter: 11,    // seconds, 0 = stay until closed
  animate: true,     // sway, hop, blink
  nopeWatch: false,  // offer "watch later" after clicking Nope
  topics: Object.fromEntries(CLIPPY_TOPICS.map((t) => [t.key, true])),
};
function clippyPrefsFrom(v) {
  const d = JSON.parse(JSON.stringify(CLIPPY_DEFAULTS));
  if (!v || typeof v !== 'object') return d;
  for (const k of ['show', 'animate', 'nopeWatch']) if (typeof v[k] === 'boolean') d[k] = v[k];
  if (['auto', 'quiet'].includes(v.popup)) d.popup = v.popup;
  if ([0, 6, 11, 20, 40].includes(v.closeAfter)) d.closeAfter = v.closeAfter;
  for (const t of CLIPPY_TOPICS) if (typeof v.topics?.[t.key] === 'boolean') d.topics[t.key] = v.topics[t.key];
  return d;
}

const TRACK_FALLBACK = ['#c892d6', '#7eae83', '#ffbc40', '#ea6f82', '#15ada3', '#9fa4e8', '#b69d93', '#6fb3e0'];

const PALETTE = ['#3e9bf5', '#e5484d', '#2fbf71', '#f0b429', '#a46bf5', '#f76b15',
  '#12c2c2', '#e93d82', '#8db600', '#6e7bff', '#c08457', '#d6409f'];
const TL_PX_PER_MIN = 3.6; // 216 px per hour
const TL_ROW = 38;
const TL_LABEL = 150;

let storedPeople = null;
try { storedPeople = JSON.parse(localStorage.getItem('tlPeople') || 'null'); } catch {}

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const app = createApp({
  data() {
    return {
      STATUSES,
      me: store.get('nick'),
      nickInput: '',
      error: '',
      view: 'schedule',
      conf: null,
      events: [],
      fetchedAt: null,
      scheduleError: null,
      users: [],
      votes: [], // {nick, eventId, status}
      day: store.get('day') || null,
      CATEGORIES,
      THEMES, EMOJIS, KIRBYS, AV_COLORS,
      installPrompt: window.__installPrompt || null,
      notif: { supported: false, permission: 'default', subscribed: false, endpoint: null,
               lead: Number(store.get('notifLead')) || 5, includeThinking: store.get('notifThinking') === '1',
               busy: false, msg: '', error: '' },
      splash: null,
      splashData: { needed: 2, splashes: [], votes: [] },
      splashInput: '', splashMsg: '', splashErr: '',
      clippy: { msg: null, queue: [], history: [], historyOpen: false, bounce: false, held: false, jump: false, happy: false, press: false, blink: false, brow: null },
      crew: { day: null, today: null, statuses: [], meetups: [] },
      statusForm: { open: false, day: null, food: '', booths: '', evening: '', note: '', busy: false, error: '' },
      meetupForm: { open: false, title: '', location: '', start: '', duration: 60, description: '', busy: false, error: '' },
      highlightMeetup: null,
      setup: { open: false, never: false },
      hn: { text: '', fileName: '', status: 'going', overwrite: false, result: null, busy: false, msg: '', error: '' },
      watch: {},   // eventId → true (my "watch later" list)
      media: {},   // eventId → { url, thumb, foundAt } (recording found on media.ccc.de)
      watchOnly: store.get('watchOnly') === '1',
      groups: [],
      group: { open: false, id: null, data: null, event: null, tab: 'chat', chatInput: '', noteInput: '', editId: null, editText: '' },
      groupRead: {},
      ASK_QUESTIONS, CLIPPY_TOPICS,
      askPrefs: JSON.parse(JSON.stringify(ASK_DEFAULTS)),
      clippyPrefs: clippyPrefsFrom(null), clippySaved: false,
      askSaved: false,
      nextOpen: false,
      nextCard: null,
      clockOffset: 0, // server clock − device clock
      nowTick: Date.now(),
      installed: window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true,
      isIos: /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
      secure: window.isSecureContext,
      av: { mode: 'create', kind: 'emoji', emoji: '🦄', kirby: 'walk', bg: '#ff9cc6', url: '', zoom: 1,
            source: null, preview: null, busy: false, error: '', saved: false },
      theme: THEMES.some((t) => t.key === store.get('theme')) ? store.get('theme') : 'default',
      motionOn: store.get('motion') ? store.get('motion') !== 'off'
        : !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches),
      search: '',
      mineOnly: store.get('mineOnly') === '1',
      category: store.get('category') ?? 'curated',
      rec: store.get('rec') || '',
      tracksSel: (() => { try { return JSON.parse(store.get('tracksSel') || '[]'); } catch { return []; } })(),
      filter: ['all', 'mine', 'anyone', 'undecided'].includes(store.get('filter')) ? store.get('filter') : 'all',
      room: '',
      live: false,
      TL_ROW, TL_LABEL,
      tlDay: store.get('tlDay') || null,
      tlPeople: storedPeople, // null = everyone
      tlShowNo: false,
      tlSel: null,
    };
  },

  computed: {
    days() { return this.conf?.days ?? []; },
    rooms() { return [...new Set(this.events.map((e) => e.room).filter(Boolean))].sort(); },
    /** Tracks with colours: from the schedule's track list, plus any track only seen on events. */
    trackList() {
      const list = [...(this.conf?.tracks ?? [])];
      const known = new Set(list.map((t) => t.name));
      for (const e of this.events) if (e.track && !known.has(e.track)) { known.add(e.track); list.push({ name: e.track }); }
      return list
        .filter((t) => this.events.some((e) => e.track === t.name))
        .map((t, i) => ({ name: t.name, color: t.color || TRACK_FALLBACK[i % TRACK_FALLBACK.length] }));
    },
    catCount() {
      const m = {};
      for (const e of this.events) m[e.category] = (m[e.category] || 0) + 1;
      return m;
    },
    eventById() { return Object.fromEntries(this.events.map((e) => [e.id, e])); },
    votesByEvent() {
      const m = {};
      for (const v of this.votes) (m[v.eventId] ??= []).push(v);
      return m;
    },
    votesBy() {
      const m = {};
      for (const v of this.votes) (m[v.nick] ??= {})[v.eventId] = v.status;
      return m;
    },
    mine() { return this.votesBy[this.me] ?? {}; },

    visible() {
      const s = this.search.trim().toLowerCase();
      return this.events.filter((e) => {
        if (this.day && e.day !== this.day) return false;
        if (this.category && e.category !== this.category) return false;
        if (this.tracksSel.length && !this.tracksSel.includes(e.track)) return false;
        if (this.rec === 'yes' && !e.recorded) return false;
        if (this.rec === 'no' && e.recorded) return false;
        if (this.room && e.room !== this.room) return false;
        const mv = this.mine[e.id];
        if (this.mineOnly && !(mv === 'going' || mv === 'thinking')) return false;
        if (this.watchOnly && !this.watch[e.id]) return false;
        if (this.filter === 'mine' && !mv) return false;
        if (this.filter === 'undecided' && mv) return false;
        if (this.filter === 'anyone' && !(this.votesByEvent[e.id]?.some((v) => v.status !== 'not_going'))) return false;
        if (s) {
          const hay = [e.title, e.subtitle, e.track, e.room, ...e.persons].join(' ').toLowerCase();
          if (!hay.includes(s)) return false;
        }
        return true;
      });
    },

    grouped() {
      const groups = [];
      let cur = null;
      for (const ev of this.visible) {
        const label = this.fmtSlot(ev.start);
        if (!cur || cur.label !== label) groups.push((cur = { key: ev.start + ev.id, label, events: [] }));
        cur.events.push(ev);
      }
      return groups;
    },

    approvedSplashes() { return this.splashData.splashes.filter((x) => x.status === 'approved'); },
    pendingSplashes() {
      const me = (this.me || '').toLowerCase();
      return this.splashData.splashes.filter((x) => x.status === 'pending').map((x) => {
        const myVote = this.splashData.votes.find((v) => v.id === x.id && v.nick.toLowerCase() === me)?.vote || 0;
        const mine = x.author.toLowerCase() === me;
        return { ...x, myVote, mine, open: !mine && !myVote };
      });
    },
    splashOpenForMe() { return this.pendingSplashes.filter((x) => x.open).length; },
    /** Install is offered where the browser can do it (prompt), on iOS (instructions) – not in plain-http pages. */
    setupNeedsInstall() { return this.secure && !this.installed && (!!this.installPrompt || this.isIos); },
    setupNeedsNotif() {
      const n = this.notif;
      if (n.subscribed || n.permission === 'denied') return false;   // blocked in the browser: nothing we can do here
      return n.supported || (this.isIos && !this.installed && this.secure);
    },
    setupAllDone() { return !this.setupNeedsInstall && !this.setupNeedsNotif; },
    watchCount() { return Object.keys(this.watch).filter((id) => this.eventById[id]).length; },
    hnToImport() { return this.hn.result ? this.hn.result.matched.filter((m) => !m.skip).length : 0; },
    groupByEvent() { return Object.fromEntries(this.groups.map((g) => [g.eventId, g])); },
    groupIsMember() { return !!this.group.data?.members.some((n) => n.toLowerCase() === (this.me || '').toLowerCase()); },
    todayServer() { return new Date(this.serverNow).toLocaleDateString('sv-SE', { timeZone: this.tz() }); },
    crewDays() {
      const list = this.days.map((d) => ({ date: d.date, label: `Day ${d.index}` }));
      if (!list.some((d) => d.date === this.todayServer)) list.unshift({ date: this.todayServer, label: 'Today' });
      return list;
    },
    crewDayLabel() {
      const d = this.crewDays.find((x) => x.date === this.crew.day);
      return (this.crew.day === this.todayServer ? 'today' : d ? d.label : '') + (this.crew.day ? ', ' + this.fmtDay(this.crew.day) : '');
    },
    myStatus() { return this.crew.statuses.find((x) => x.nick.toLowerCase() === (this.me || '').toLowerCase()) || null; },
    crewMeetupsOfDay() {
      return this.crew.meetups.filter((m) => new Date(m.start).toLocaleDateString('sv-SE', { timeZone: this.tz() }) === this.crew.day);
    },
    crewSilent() {
      const posted = new Set(this.crew.statuses.map((x) => x.nick.toLowerCase()));
      return this.users.map((u) => u.nick).filter((n) => n !== this.me && !posted.has(n.toLowerCase()));
    },
    serverNow() { return this.nowTick + this.clockOffset; },
    /** My next picked talk (for the header chip). */
    nextUp() {
      const ok = this.notif.includeThinking ? ['going', 'thinking'] : ['going'];
      const t = this.serverNow - 60000;
      return this.events.filter((e) => ok.includes(this.mine[e.id]) && Date.parse(e.start) > t)
        .sort((a, b) => a.start.localeCompare(b.start))[0] || null;
    },
    nextUpMin() { return this.nextUp ? Math.max(0, Math.round((Date.parse(this.nextUp.start) - this.serverNow) / 60000)) : null; },
    nxMin() { return this.nextCard?.event ? Math.round((Date.parse(this.nextCard.event.start) - this.serverNow) / 60000) : null; },
    nxDur() { const e = this.nextCard?.event; return e ? Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60000) : 0; },
    leaveHint() {
      const w = this.nextCard?.walkMin, m = this.nxMin;
      if (w == null || w === 0 || m == null || m < 0) return null;
      if (m <= w) return { text: '🏃 Leave now – you need about ' + w + ' min to get there.', cls: 'late' };
      if (m - w <= 15) return { text: '⏱ Leave in about ' + (m - w) + ' min.', cls: 'soon' };
      return null;
    },

    /** Every person gets their own colour, assigned by position in the (sorted) user list. */
    colorMap() {
      const m = {};
      this.users.forEach((u, i) => {
        m[u.nick.toLowerCase()] = i < PALETTE.length ? PALETTE[i] : `hsl(${(i * 137.508) % 360} 65% 55%)`;
      });
      return m;
    },

    // ---------- timeline ----------
    tlDayValue() {
      if (this.tlDay && this.days.some((d) => d.date === this.tlDay)) return this.tlDay;
      const today = new Date().toLocaleDateString('sv-SE', { timeZone: this.tz() });
      return this.days.find((d) => d.date === today)?.date ?? this.days[0]?.date ?? null;
    },
    tlDayEvents() { return this.events.filter((e) => e.day === this.tlDayValue); },
    tlRange() {
      if (!this.tlDayEvents.length) return null;
      const H = 3600000;
      const start = Math.floor(Math.min(...this.tlDayEvents.map((e) => Date.parse(e.start))) / H) * H;
      const end = Math.ceil(Math.max(...this.tlDayEvents.map((e) => Date.parse(e.end))) / H) * H;
      return { start, end };
    },
    tlWidth() { return this.tlRange ? ((this.tlRange.end - this.tlRange.start) / 60000) * TL_PX_PER_MIN : 0; },
    tlHours() {
      if (!this.tlRange) return [];
      const out = [];
      for (let t = this.tlRange.start; t <= this.tlRange.end; t += 3600000) {
        out.push({ t, x: this.tlX(new Date(t).toISOString()), label: this.fmtTime(new Date(t).toISOString()) });
      }
      return out;
    },
    /** My own going/thinking events of the day, drawn as faint bands behind every lane. */
    tlMyBands() {
      return this.tlDayEvents
        .filter((e) => this.mine[e.id] === 'going' || this.mine[e.id] === 'thinking')
        .map((e) => ({ id: e.id, status: this.mine[e.id], x: this.tlX(e.start), w: this.tlX(e.end) - this.tlX(e.start) }));
    },
    tlLanes() {
      const myPlan = this.tlDayEvents.filter((e) => this.mine[e.id] === 'going' || this.mine[e.id] === 'thinking');
      const others = this.users.map((u) => u.nick).filter((n) => n !== this.me && this.tlIsSelected(n));
      return [this.me, ...others].map((nick) => {
        const picks = this.votesBy[nick] ?? {};
        const evs = this.tlDayEvents
          .filter((e) => picks[e.id] && (this.tlShowNo || picks[e.id] !== 'not_going'))
          .sort((a, b) => a.start.localeCompare(b.start));
        const rowEnds = []; // greedy packing so overlapping picks stack instead of hiding each other
        let same = 0, clash = 0;
        const items = evs.map((ev) => {
          let row = rowEnds.findIndex((end) => end <= ev.start);
          if (row < 0) { row = rowEnds.length; rowEnds.push(ev.end); } else rowEnds[row] = ev.end;
          const status = picks[ev.id];
          const isOther = nick !== this.me && status !== 'not_going';
          const isSame = isOther && myPlan.some((m) => m.id === ev.id);
          const isClash = isOther && !isSame && myPlan.some((m) => m.start < ev.end && ev.start < m.end);
          if (isSame) same++;
          if (isClash) clash++;
          const x = this.tlX(ev.start);
          return { ev, status, row, x, w: Math.max(this.tlX(ev.end) - x - 3, 24), same: isSame, clash: isClash };
        });
        return { nick, items, rows: Math.max(rowEnds.length, 1), same, clash };
      });
    },
    tlSelEvent() { return this.tlSel ? this.eventById[this.tlSel] : null; },

    /** For each event: titles of *my* "going" events overlapping it. */
    clashes() {
      const going = Object.entries(this.mine)
        .filter(([, s]) => s === 'going')
        .map(([id]) => this.eventById[id])
        .filter(Boolean);
      const out = {};
      for (const ev of this.events) {
        if (this.mine[ev.id] === 'not_going') continue;
        const hits = going.filter((g) => g.id !== ev.id && g.start < ev.end && ev.start < g.end).map((g) => g.title);
        if (hits.length) out[ev.id] = hits;
      }
      return out;
    },
  },

  watch: {
    day(v) { store.set('day', v); },
    filter(v) { store.set('filter', v); },
    theme() { this.applyTheme(); },
    view(v) { if (v === 'crew') this.loadCrew(this.crew.day || this.todayServer); },
    me(v) { if (v && this.notif.subscribed) this.syncSubscription(); }, // same device, other nickname
    motionOn() { this.applyTheme(); },
    mineOnly(v) { store.set('mineOnly', v ? '1' : null); },
    watchOnly(v) { store.set('watchOnly', v ? '1' : null); },
    'hn.overwrite'() { if (this.hn.result) this.hnPreview(); },
    'hn.status'() { if (this.hn.result) this.hnPreview(); },
    category(v) { store.set('category', v); },
    rec(v) { store.set('rec', v || null); },
    tracksSel: { deep: true, handler(v) { store.set('tracksSel', JSON.stringify(v)); } },
    tlDay(v) { store.set('tlDay', v); this.tlSel = null; },
    tlPeople: { deep: true, handler(v) { store.set('tlPeople', v ? JSON.stringify(v) : null); } },
  },

  methods: {
    async login(nick) {
      this.error = '';
      try {
        const u = await api('POST', '/api/users', { nick });
        this.me = u.nick;
        store.set('nick', u.nick);
        this.nickInput = '';
        await this.loadUsers();
        this.clippyStartup();
        this.setupMaybeShow();
      } catch (e) { this.error = e.message; }
    },
    logout() { this.me = null; store.set('nick', null); },

    myVote(id) { return this.mine[id]; },
    othersFor(id) { return (this.votesByEvent[id] ?? []).filter((v) => v.nick !== this.me); },
    count(id, status) { return (this.votesByEvent[id] ?? []).filter((v) => v.status === status).length; },
    picksOf(nick, status) {
      const p = this.votesBy[nick] ?? {};
      return Object.keys(p).filter((id) => p[id] === status).map((id) => this.eventById[id]).filter(Boolean)
        .sort((a, b) => a.start.localeCompare(b.start));
    },

    async vote(eventId, status) {
      const next = this.mine[eventId] === status ? null : status; // click again to clear
      this.applyVote({ nick: this.me, eventId, status: next }); // optimistic
      try {
        await api('PUT', '/api/votes', { nick: this.me, eventId, status: next });
        if (['going', 'thinking'].includes(next)) this.clippyAskGroup(this.groupByEvent[eventId]);
        if (next === 'not_going' && this.clippyPrefs.nopeWatch && !this.watch[eventId] && this.eventById[eventId]?.recorded !== false) {
          this.say(`📺 Not going to “${this.eventById[eventId].title}”? I can tell you when the recording is on media.ccc.de.`,
            { kind: 'media', key: `nope-watch:${eventId}`, actions: [{ label: '📺 Watch later', name: 'watch', arg: eventId }, { label: 'Don’t ask again', name: 'nope-watch-off' }] });
        }
      } catch (e) {
        alert(e.message);
        this.loadVotes();
      }
    },
    applyVote({ nick, eventId, status }) {
      const i = this.votes.findIndex((v) => v.nick.toLowerCase() === nick.toLowerCase() && v.eventId === eventId);
      if (status === null) { if (i >= 0) this.votes.splice(i, 1); }
      else if (i >= 0) this.votes[i] = { ...this.votes[i], status };
      else this.votes.push({ nick, eventId, status });
    },

    // ---------- profile pictures ----------
    avatarUrl(nick) {
      const u = nick && this.users.find((x) => x.nick.toLowerCase() === nick.toLowerCase());
      return u?.avatar ? `/api/users/${encodeURIComponent(u.nick)}/avatar?v=${encodeURIComponent(u.avatar)}` : null;
    },
    /** Draw the current editor state onto a 256×256 canvas and show it as preview. */
    async renderAvatar() {
      const a = this.av;
      a.error = ''; a.saved = false;
      const S = 256, c = document.createElement('canvas');
      c.width = c.height = S;
      const ctx = c.getContext('2d');
      ctx.fillStyle = a.bg; ctx.fillRect(0, 0, S, S);
      try {
        if (a.mode === 'create' && a.kind === 'emoji') {
          if (!a.emoji.trim()) return;
          ctx.font = '160px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(a.emoji.trim(), S / 2, S / 2 + 12);
        } else if (a.mode === 'create') {
          const im = await loadImage(`/themes/kirby/avatars/${a.kirby}.png`);
          const k = Math.max(1, Math.floor(180 / Math.max(im.width, im.height))); // whole-pixel scaling keeps it crisp
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(im, Math.round((S - im.width * k) / 2), Math.round((S - im.height * k) / 2 + 6), im.width * k, im.height * k);
        } else {
          if (!a.source) return;
          const im = a.source, side = Math.min(im.width, im.height) / a.zoom;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, S, S);
        }
        a.preview = c.toDataURL(a.mode === 'create' ? 'image/png' : 'image/webp', 0.9);
      } catch (e) { a.error = e.message; }
    },
    async onAvatarFile(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) { this.av.error = 'Please choose an image file'; return; }
      const url = URL.createObjectURL(file);
      try {
        this.av.source = await loadImage(url);
        this.av.zoom = 1;
        await this.renderAvatar();
      } catch (e) { this.av.error = e.message; }
    },
    async loadAvatarUrl() {
      const a = this.av;
      a.busy = true; a.error = '';
      try {
        const res = await fetch('/api/image-proxy?url=' + encodeURIComponent(a.url));
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
        a.source = await loadImage(URL.createObjectURL(await res.blob()));
        a.zoom = 1;
        await this.renderAvatar();
      } catch (e) { a.error = e.message; }
      finally { a.busy = false; }
    },
    async saveAvatar() {
      const a = this.av;
      a.busy = true; a.error = '';
      try {
        const blob = await (await fetch(a.preview)).blob();
        const res = await fetch(`/api/users/${encodeURIComponent(this.me)}/avatar`, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
        await this.loadUsers();
        a.preview = null; a.saved = true;
        setTimeout(() => (a.saved = false), 2500);
      } catch (e) { a.error = e.message; }
      finally { a.busy = false; }
    },
    async removeAvatar() {
      if (!confirm('Remove your profile picture?')) return;
      await api('DELETE', `/api/users/${encodeURIComponent(this.me)}/avatar`).catch((e) => (this.av.error = e.message));
      await this.loadUsers();
    },

    // ---------- Clippy ----------
    clippyStore(kind, val) {
      const k = `clippy:${kind}:${(this.me || '').toLowerCase()}`;
      if (val === undefined) { try { return JSON.parse(store.get(k) || 'null'); } catch { return null; } }
      store.set(k, JSON.stringify(val));
    },
    /** Show a note in Clippy's bubble (queued if one is showing) and keep it in the history. `key` = say it only once. */
    say(text, { kind = 'info', eventId = null, key = null, actions = null } = {}) {
      if (key) {
        const seen = this.clippyStore('seen') || {};
        if (seen[key]) return;
        seen[key] = Date.now();
        for (const k in seen) if (Date.now() - seen[k] > 14 * 86400000) delete seen[k];
        this.clippyStore('seen', seen);
      }
      const item = { t: Date.now(), text, kind, eventId, actions };
      this.clippy.history.unshift(item);
      this.clippy.history.splice(60);
      this.clippyStore('history', this.clippy.history);
      const prefs = this.clippyPrefs;
      const topic = CLIPPY_TOPICS.find((t) => t.kinds.includes(kind));
      if (topic && !prefs.topics[topic.key]) return; // muted topic: only kept in the history
      if (!prefs.show) return;
      if (this.clippy.msg || prefs.popup === 'quiet') this.clippy.queue.push(item); else this.showClippy(item);
    },
    showClippy(item) {
      const c = this.clippy;
      c.msg = item;
      c.bounce = false; requestAnimationFrame(() => requestAnimationFrame(() => (c.bounce = true)));
      setTimeout(() => (c.bounce = false), 800);
      clearTimeout(this._clippyTimer);
      if (!c.held && this.clippyPrefs.closeAfter) this._clippyTimer = setTimeout(() => this.clippyNext(), this.clippyPrefs.closeAfter * 1000);
      this.$nextTick(() => this.placeClippyBubble());
    },
    /** Keep the bubble inside the window, wherever Clippy ends up in the (wrapping) header. */
    placeClippyBubble() {
      const b = document.querySelector('.clippy-bubble');
      if (!b) return;
      b.style.setProperty('--cb-shift', '0px');
      const r = b.getBoundingClientRect();
      const pad = 8;
      let shift = 0;
      if (r.left < pad) shift = pad - r.left;                                  // too far left → move right
      else if (r.right > innerWidth - pad) shift = innerWidth - pad - r.right; // too far right → move left
      if (shift) b.style.setProperty('--cb-shift', `${Math.round(shift)}px`);
    },
    saveClippyPrefs() {
      this.clippyPrefs = clippyPrefsFrom(this.clippyPrefs);
      this.clippyStore('prefs', this.clippyPrefs);
      if (this.clippyPrefs.popup === 'auto' && !this.clippy.msg && this.clippy.queue.length) this.clippyNext();
      if (!this.clippyPrefs.closeAfter) clearTimeout(this._clippyTimer);
      this.clippySaved = true; clearTimeout(this._clippySavedT);
      this._clippySavedT = setTimeout(() => (this.clippySaved = false), 1800);
    },
    resetClippyPrefs() { this.clippyPrefs = clippyPrefsFrom(null); this.saveClippyPrefs(); },
    clippyDemo() {
      this.clippyPrefs.show = true;
      this.showClippy({ t: Date.now(), text: '📎 Hi! This is how my notes look. You can change what I tell you right here.', kind: 'info' });
      scrollTo({ top: 0, behavior: 'smooth' });
    },
    clippyNext() {
      const next = this.clippy.queue.shift();
      if (next) this.showClippy(next);
      else { this.clippy.msg = null; clearTimeout(this._clippyTimer); if (!this.clippy.historyOpen) this.clippy.happy = false; }
    },
    clippyHold(on) {
      this.clippy.held = on;
      clearTimeout(this._clippyTimer);
      if (!on && this.clippy.msg && this.clippyPrefs.closeAfter) this._clippyTimer = setTimeout(() => this.clippyNext(), 5000);
    },
    /** Idle: besides the constant sway, hop at a random moment every 4–14 s. */
    clippyIdleJump() {
      clearTimeout(this._clippyIdle);
      this._clippyIdle = setTimeout(() => {
        if (!this.clippy.happy && this.clippyPrefs.animate) {
          this.clippy.jump = true;
          setTimeout(() => (this.clippy.jump = false), 750);
        }
        this.clippyIdleJump();
    this.clippyFace();
    addEventListener('resize', () => this.placeClippyBubble());
      }, 4000 + Math.random() * 10000);
    },
    /** Face: blink every 2–6 s (sometimes twice), move the eyebrows every 3–9 s. */
    clippyFace() {
      const blinkOnce = (then) => { if (!this.clippyPrefs.animate) return; this.clippy.blink = true; setTimeout(() => { this.clippy.blink = false; then && setTimeout(then, 140); }, 170); };
      const blinkLoop = () => {
        clearTimeout(this._clippyBlink);
        this._clippyBlink = setTimeout(() => { blinkOnce(Math.random() < 0.25 ? () => blinkOnce() : null); blinkLoop(); }, 2000 + Math.random() * 4000);
      };
      const browLoop = () => {
        clearTimeout(this._clippyBrow);
        this._clippyBrow = setTimeout(() => {
          if (!this.clippy.happy && this.clippyPrefs.animate) {
            this.clippy.brow = ['up', 'l', 'r', 'wiggle', 'up', 'frown'][Math.floor(Math.random() * 6)];
            setTimeout(() => (this.clippy.brow = null), 900 + Math.random() * 600);
          }
          browLoop();
        }, 3000 + Math.random() * 6000);
      };
      blinkLoop(); browLoop();
    },
    clippyPress() {
      this.clippy.press = false;
      requestAnimationFrame(() => requestAnimationFrame(() => (this.clippy.press = true))); // restart the animation
      clearTimeout(this._clippyPressT);
      this._clippyPressT = setTimeout(() => (this.clippy.press = false), 450);
    },
    clippyClick() {
      this.clippyPress();
      if (this._clippyClick) { // second click within 280 ms → history
        clearTimeout(this._clippyClick); this._clippyClick = null;
        this.clippy.historyOpen = !this.clippy.historyOpen;
        if (!this.clippy.historyOpen) this.clippy.happy = false;
        return;
      }
      this._clippyClick = setTimeout(() => {
        this._clippyClick = null;
        const c = this.clippy;
        if (c.historyOpen) { c.historyOpen = false; c.happy = false; }
        else if (c.msg || c.queue.length) this.clippyNext();
        else this.clippyNextTalk(true);
      }, 280);
    },
    clearClippy() { this.clippy.history = []; this.clippyStore('history', []); },
    fmtClock(iso) {
      const d = new Date(iso);
      const sameDay = d.toDateString() === new Date().toDateString();
      return (sameDay ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ') + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    },
    fmtAgo(t) {
      const m = Math.round((Date.now() - t) / 60000);
      if (m < 1) return 'just now';
      if (m < 60) return `${m} min ago`;
      if (m < 24 * 60) return `${Math.round(m / 60)} h ago`;
      return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    },
    joinNames(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; },
    /** "Your next talk …" incl. walking time; `soon` = the reminder right before it starts. */
    async clippyNextTalk(force = false, soon = false) {
      if (!this.me) return;
      const qs = new URLSearchParams({ nick: this.me });
      if (this.notif.includeThinking) qs.set('thinking', '1');
      let info;
      try { info = await api('GET', '/api/next?' + qs); } catch { return; }
      if (!info.event) {
        if (force) this.say('It looks like you haven’t picked any upcoming talks yet. Mark some as ✅ Going and I’ll keep track of them!', { kind: 'next' });
        return;
      }
      const e = info.event, m = info.startsInMin, w = info.walkMin;
      const place = e.room + (e.location ? ` (${e.location})` : '');
      let walk = '';
      if (w === 0) walk = ` You can stay in your seat after “${info.from.title}”.`;
      else if (w != null) walk = ` 🚶 It’s about a ${w} min walk from ${info.from.room}.`;
      const friends = info.friendsGoing.length ? ` ${this.joinNames(info.friendsGoing)} ${info.friendsGoing.length === 1 ? 'is' : 'are'} going too.` : '';
      if (soon) {
        const leave = w > 0 ? (m <= w ? ' Better leave now!' : ` Leave in about ${m - w} min.`) : '';
        this.say(`⏰ It looks like “${e.title}” is about to start! ${m} min left – ${place}.${walk}${leave}`, { kind: 'soon', eventId: e.id, key: `soon:${e.id}` });
        return;
      }
      const when = m > 0 ? `starts at ${this.fmtTime(e.start)} (in ${this.fmtDuration(m)})` : 'is running right now';
      this.say(`Your next talk “${e.title}” ${when} in ${place}.${walk}${friends}`, { kind: 'next', eventId: e.id, key: force ? null : `next:${e.id}` });
    },
    /** Every 30 s: remind shortly before the next talk (earlier if the walk is longer). */
    async clippyTick() {
      await this.clippyAsk().catch(() => {});
      if (!this.me || !this.nextUp) return;
      const m = this.nextUpMin;
      if (m > this.notif.lead + 10) return;
      const seen = this.clippyStore('seen') || {};
      if (seen[`soon:${this.nextUp.id}`]) return;
      const qs = new URLSearchParams({ nick: this.me, event: this.nextUp.id });
      const info = await api('GET', '/api/next?' + qs).catch(() => null);
      if (info?.event && info.startsInMin <= Math.max(this.notif.lead, (info.walkMin ?? 0) + 1)) this.clippyNextTalk(false, true);
    },
    /** Someone else picked a talk I'm going to / thinking about. */
    clippyVoteNote(v) {
      if (!this.me || v.nick.toLowerCase() === this.me.toLowerCase()) return;
      const mineNow = this.mine[v.eventId];
      if (!['going', 'thinking'].includes(v.status) || !['going', 'thinking'].includes(mineNow)) return;
      const ev = this.eventById[v.eventId];
      if (!ev) return;
      const text = v.status === 'going' ? `🎉 ${v.nick} is going to “${ev.title}” too!` : `🤔 ${v.nick} is also thinking about “${ev.title}”.`;
      this.say(`${text} (${this.fmtDayShort(ev.start)}, ${this.fmtTime(ev.start)}, ${ev.room})`,
        { kind: 'vote', eventId: ev.id, key: `vote:${v.nick.toLowerCase()}:${ev.id}:${v.status}`, actions: this.groupActions(ev.id) });
    },
    /** While I was away: who picked talks I picked. */
    clippyVotesSince(last) {
      const me = this.me.toLowerCase();
      const seen = this.clippyStore('seen') || {};
      const hits = this.votes.filter((v) => v.nick.toLowerCase() !== me && ['going', 'thinking'].includes(v.status)
        && ['going', 'thinking'].includes(this.mine[v.eventId]) && this.eventById[v.eventId]
        && v.updatedAt && new Date(v.updatedAt.replace(' ', 'T') + 'Z').toISOString() > last
        && !seen[`vote:${v.nick.toLowerCase()}:${v.eventId}:${v.status}`]);
      if (!hits.length) return;
      hits.forEach((v) => (seen[`vote:${v.nick.toLowerCase()}:${v.eventId}:${v.status}`] = Date.now()));
      this.clippyStore('seen', seen);
      if (hits.length === 1) return this.clippyVoteNote(hits[0]);
      const names = [...new Set(hits.map((v) => v.nick))];
      const talks = [...new Set(hits.map((v) => v.eventId))];
      const first = this.eventById[talks[0]];
      this.say(`🎉 While you were away ${this.joinNames(names)} picked ${talks.length === 1 ? `“${first.title}”` : `${talks.length} of your talks, e.g. “${first.title}”`} too.`,
        { kind: 'vote', eventId: first.id, actions: [{ label: 'Open People', name: 'people' }] });
    },

    // ---------- import from Halfnarp ----------
    statusIcon(k) { return STATUSES.find((x) => x.key === k)?.icon || ''; },
    async hnFile(file) {
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) { this.hn.error = 'That file is too big for a halfnarp export.'; return; }
      this.hn.text = await file.text();
      this.hn.fileName = file.name;
      this.hnPreview();
    },
    /** Understands the halfnarp .ics, the "my-preferences" JSON, and plain lists of titles or links. */
    hnParse(text) {
      const t = text.trim();
      const items = [];
      if (/^[\[{]/.test(t)) {
        let data;
        try { data = JSON.parse(t); } catch { throw new Error('This looks like JSON, but it can’t be read.'); }
        const list = Array.isArray(data) ? data : data.preferred_submissions || data.talks || data.events || [];
        for (const x of list) {
          if (typeof x === 'number' || /^\d+$/.test(String(x))) items.push({ nums: [String(x)], raw: `#${x}` });
          else if (typeof x === 'string') items.push(/^https?:/.test(x) ? { url: x, raw: x } : { title: x, raw: x });
          else if (x && typeof x === 'object') items.push({ title: x.title || x.name || '', url: x.url || '', nums: [x.id, x.event_id, x.submission_id].filter((v) => v != null).map(String), code: x.code || '', raw: x.title || x.code || JSON.stringify(x).slice(0, 60) });
        }
        return { format: 'JSON', items };
      }
      if (/BEGIN:VEVENT/i.test(t)) {
        const lines = t.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'); // unfold folded lines
        const unesc = (v) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
        let cur = null;
        for (const line of lines) {
          if (/^BEGIN:VEVENT/i.test(line)) cur = {};
          else if (/^END:VEVENT/i.test(line)) { if (cur) items.push({ ...cur, raw: cur.title || cur.url || cur.uid || '?' }); cur = null; }
          else if (cur) {
            const m = line.match(/^([A-Z-]+)(;[^:]*)?:(.*)$/i);
            if (!m) continue;
            const [, k, , v] = m;
            if (/^SUMMARY$/i.test(k)) cur.title = unesc(v);
            else if (/^URL$/i.test(k)) cur.url = v.trim();
            else if (/^UID$/i.test(k)) cur.uid = v.trim();
            else if (/^DTSTART$/i.test(k)) cur.start = v.trim();
          }
        }
        return { format: 'calendar file', items };
      }
      for (const line of t.split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
        items.push(/^https?:\/\//.test(line) ? { url: line, raw: line } : { title: line.replace(/^[-*•\d.)\s]+/, ''), raw: line });
      }
      return { format: 'list', items };
    },
    hnMatch(item) {
      const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
      const evs = this.events;
      const hay = [item.url, item.uid, item.raw].filter(Boolean).join(' ');
      const code = item.code || (hay.match(/\/talk\/([A-Za-z0-9]+)/) || [])[1];
      if (code) { const e = evs.find((x) => x.code && x.code.toLowerCase() === code.toLowerCase()); if (e) return { ev: e, how: 'code' }; }
      const guid = (hay.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [])[0];
      if (guid) { const e = evs.find((x) => x.id.toLowerCase() === guid.toLowerCase()); if (e) return { ev: e, how: 'guid' }; }
      if (item.url) {
        const tail = item.url.replace(/[?#].*$/, '').replace(/\/$/, '').split('/').pop().replace(/\.html$/, '');
        const e = evs.find((x) => (x.url && x.url.replace(/\/$/, '').endsWith('/' + tail)) || (x.slug && x.slug === tail));
        if (e) return { ev: e, how: 'link' };
      }
      const nums = [...(item.nums || []), ...((item.url || '').match(/\/events?\/(\d+)/) || []).slice(1)];
      // numeric ids can repeat across the merged sources: prefer the curated talk, skip if still ambiguous
      for (const n of nums) {
        let hits = evs.filter((x) => x.num === n);
        if (hits.length > 1) hits = hits.filter((x) => x.category === 'curated');
        if (hits.length === 1) return { ev: hits[0], how: 'id' };
      }
      const title = norm(item.title);
      if (title) {
        const same = evs.filter((x) => norm(x.title) === title);
        if (same.length) {
          const at = item.start ? Date.parse(item.start.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/, '$1-$2-$3T$4:$5:$6$7')) : NaN;
          same.sort((a, b) => (Number.isNaN(at) ? 0 : Math.abs(Date.parse(a.start) - at) - Math.abs(Date.parse(b.start) - at)));
          return { ev: same[0], how: 'title' };
        }
        if (title.length >= 10) {
          const e = evs.find((x) => { const n = norm(x.title); return n.length >= 10 && (n.includes(title) || title.includes(n)); });
          if (e) return { ev: e, how: 'probable' };
        }
      }
      return null;
    },
    hnPreview() {
      this.hn.error = ''; this.hn.msg = ''; this.hn.result = null;
      try {
        const { format, items } = this.hnParse(this.hn.text);
        if (!items.length) throw new Error('No talks found in there. Is it the 40C3.ics from the halfnarp?');
        const matched = [], unmatched = [], seen = new Set();
        for (const it of items) {
          const m = this.hnMatch(it);
          if (!m) { unmatched.push(it.raw || it.title || it.url); continue; }
          if (seen.has(m.ev.id)) continue;
          seen.add(m.ev.id);
          const cur = this.myVote(m.ev.id);
          matched.push({ ...m, skip: !!cur && !this.hn.overwrite || cur === this.hn.status });
        }
        matched.sort((a, b) => a.ev.start.localeCompare(b.ev.start));
        this.hn.result = { format, matched, unmatched };
      } catch (e) { this.hn.error = e.message; }
    },
    async hnImport() {
      const todo = this.hn.result.matched.filter((m) => !m.skip);
      this.hn.busy = true; this.hn.error = '';
      let done = 0;
      try {
        for (const m of todo) {
          await api('PUT', '/api/votes', { nick: this.me, eventId: m.ev.id, status: this.hn.status });
          this.applyVote({ nick: this.me, eventId: m.ev.id, status: this.hn.status });
          done++;
        }
        this.hn.msg = `✓ Imported ${done} talk${done === 1 ? '' : 's'} as ${this.statusIcon(this.hn.status)}.`;
        this.hn.result = null; this.hn.text = ''; this.hn.fileName = '';
        this.say(`📥 I imported ${done} talks from your halfnarp. Check the Timeline for overlaps – I marked clashes with ⚡.`, { kind: 'info', actions: [{ label: 'Open Timeline', name: 'timeline' }] });
      } catch (e) { this.hn.error = `Stopped after ${done}: ${e.message}`; }
      finally { this.hn.busy = false; }
    },

    // ---------- watch later (recordings on media.ccc.de) ----------
    mediaUrl(ev) { return this.media[ev.id]?.url || 'https://media.ccc.de/search?q=' + encodeURIComponent(ev.title); },
    async loadMedia() {
      const list = await api('GET', '/api/media').catch(() => null);
      if (list) this.media = Object.fromEntries(list.map((m) => [m.eventId, m]));
    },
    async loadWatch() {
      if (!this.me) return [];
      const list = await api('GET', '/api/watch?nick=' + encodeURIComponent(this.me)).catch(() => null);
      if (!list) return [];
      this.watch = Object.fromEntries(list.map((w) => [w.eventId, true]));
      for (const w of list) if (w.url) this.media[w.eventId] = { url: w.url, thumb: w.thumb, foundAt: w.foundAt };
      return list;
    },
    async toggleWatch(eventId, force = null) {
      const on = force ?? !this.watch[eventId];
      if (on) this.watch = { ...this.watch, [eventId]: true };
      else { const w = { ...this.watch }; delete w[eventId]; this.watch = w; }
      const r = await api('PUT', '/api/watch', { nick: this.me, eventId, on }).catch((e) => { alert(e.message); return null; });
      if (!r || !on) return;
      const ev = this.eventById[eventId];
      if (r.media) {
        this.media[eventId] = r.media;
        this.say(`📺 “${ev.title}” is already on media.ccc.de – enjoy!`, { kind: 'media', actions: [{ label: '▶ Watch', name: 'url', arg: r.media.url }] });
      } else {
        this.say(`📺 Added “${ev.title}” to watch later. I’ll search media.ccc.de and tell you as soon as the recording is online.`,
          { kind: 'media', actions: [{ label: '🔎 Search now', name: 'url', arg: this.mediaUrl(ev) }] });
      }
    },
    /** A recording I wanted was found (live event or since my last visit). */
    clippyMedia(eventId, url, title) {
      this.say(`📺 “${title}” is now on media.ccc.de! The recording you wanted to watch later is online.`,
        { kind: 'media', eventId, key: `media:${eventId}`, actions: [{ label: '▶ Watch', name: 'url', arg: url }] });
    },

    // ---------- groups (one per talk): members, chat, shared notes ----------
    async loadGroups() { this.groups = await api('GET', '/api/groups').catch(() => this.groups); },
    isGroupMemberOf(g) { return g.members.some((n) => n.toLowerCase() === (this.me || '').toLowerCase()); },
    groupUnread(g) {
      if (!this.isGroupMemberOf(g) || !g.lastMessageId) return '';
      const read = this.groupRead[g.id] || 0;
      return g.lastMessageId > read ? '•' : ''; // new messages since I last opened the chat
    },
    markGroupRead(g) {
      const last = g.messages?.length ? g.messages[g.messages.length - 1].id : g.lastMessageId;
      if (!last) return;
      this.groupRead = { ...this.groupRead, [g.id]: last };
      this.clippyStore('groupRead', this.groupRead);
    },
    groupActions(eventId) {
      return [{ label: this.groupByEvent[eventId] ? '👥 Group' : '👥 Start a group', name: 'group', arg: eventId }];
    },
    /** Open the group of a talk – or create it (that's how groups are started, e.g. from the Timeline). */
    async openGroupFor(eventId) {
      let g = this.groupByEvent[eventId];
      if (!g) {
        const r = await api('POST', '/api/groups', { nick: this.me, eventId }).catch((e) => { alert(e.message); return null; });
        if (!r) return;
        await this.loadGroups();
        g = this.groups.find((x) => x.id === r.id);
        if (!r.existed) this.say(`👥 Group created! Everyone who picked “${this.eventById[eventId]?.title}” gets asked to join.`, { kind: 'group' });
      }
      if (g) this.openGroup(g.id);
    },
    async openGroup(id) {
      this.nextOpen = false;
      Object.assign(this.group, { open: true, id, data: null, tab: 'chat', editId: null });
      await this.refreshGroup();
      this.scrollChat();
    },
    async refreshGroup() {
      if (!this.group.open) return;
      const d = await api('GET', `/api/groups/${this.group.id}?nick=${encodeURIComponent(this.me)}`).catch(() => null);
      if (!d) { this.group.open = false; return; }
      this.group.data = d;
      this.group.event = this.eventById[d.eventId] || null;
      if (this.groupIsMember) this.markGroupRead({ id: d.id, messages: d.messages });
    },
    closeGroup() { this.group.open = false; this.clippy.happy = false; },
    scrollChat() { this.$nextTick(() => { const el = this.$refs.chatList; if (el) el.scrollTop = el.scrollHeight; }); },
    async joinGroup(join) {
      await api('POST', `/api/groups/${this.group.id}/join`, { nick: this.me, join }).catch((e) => alert(e.message));
      await Promise.all([this.refreshGroup(), this.loadGroups()]);
    },
    async sendGroupMessage() {
      const text = this.group.chatInput.trim();
      if (!text) return;
      this.group.chatInput = '';
      const r = await api('POST', `/api/groups/${this.group.id}/messages`, { nick: this.me, text }).catch((e) => { alert(e.message); return null; });
      if (r && !this.group.data.messages.some((m) => m.id === r.message.id)) this.group.data.messages.push(r.message);
      this.markGroupRead({ id: this.group.id, messages: this.group.data.messages });
      this.scrollChat();
    },
    async addGroupNote() {
      const text = this.group.noteInput.trim();
      if (!text) return;
      await api('POST', `/api/groups/${this.group.id}/notes`, { nick: this.me, text }).catch((e) => alert(e.message));
      this.group.noteInput = '';
      await this.refreshGroup();
    },
    async saveGroupNote(n) {
      await api('PUT', `/api/groups/${this.group.id}/notes/${n.id}`, { nick: this.me, text: this.group.editText }).catch((e) => alert(e.message));
      this.group.editId = null;
      await this.refreshGroup();
    },
    async deleteGroupNote(n) {
      if (!confirm('Delete this note?')) return;
      await api('DELETE', `/api/groups/${this.group.id}/notes/${n.id}?nick=${encodeURIComponent(this.me)}`).catch((e) => alert(e.message));
      await this.refreshGroup();
    },
    /** Clippy asks to join a group for a talk I picked (once per group). */
    clippyAskGroup(g, by = null) {
      if (!g || this.isGroupMemberOf(g)) return;
      const ev = this.eventById[g.eventId];
      if (!ev || !['going', 'thinking'].includes(this.mine[g.eventId])) return;
      this.say(`👥 ${by || g.createdBy} started a group for “${ev.title}” – chat and shared notes. Want to join?`,
        { kind: 'group', eventId: ev.id, key: `group-ask:${g.id}`, actions: [{ label: '🙋 Join', name: 'group-join', arg: g.id }, { label: 'Open', name: 'group-open', arg: g.id }] });
    },
    async onGroupEvent(d) {
      await this.loadGroups();
      if (this.group.open && this.group.id === d.id) {
        if (d.event === 'message' && this.group.data && !this.group.data.messages.some((m) => m.id === d.message.id)) {
          this.group.data.messages.push(d.message);
          if (this.groupIsMember) this.markGroupRead({ id: d.id, messages: this.group.data.messages });
          this.scrollChat();
        } else await this.refreshGroup();
      }
      if (!this.me) return;
      const me = this.me.toLowerCase();
      const g = this.groups.find((x) => x.id === d.id);
      if (d.event === 'created' && d.by.toLowerCase() !== me) this.clippyAskGroup(g, d.by);
      else if (d.event === 'message' && d.message.nick.toLowerCase() !== me && g && this.isGroupMemberOf(g) && !(this.group.open && this.group.id === d.id)) {
        // a short note, at most every 2 minutes per group
        this._chatSaid ??= {};
        if (Date.now() - (this._chatSaid[d.id] || 0) > 120000) {
          this._chatSaid[d.id] = Date.now();
          this.say(`💬 ${d.message.nick} in “${d.title}”: ${d.message.text.slice(0, 120)}`, { kind: 'chat', actions: [{ label: 'Open chat', name: 'group-open', arg: d.id }] });
        }
      } else if (d.event === 'join' && d.nick.toLowerCase() !== me && g && g.createdBy.toLowerCase() === me) {
        this.say(`🙋 ${d.nick} joined your group for “${d.title}”.`, { kind: 'group', key: `group-join:${d.id}:${d.nick.toLowerCase()}` });
      }
    },

    announceNewTalks(list) {
      const seen = this.clippyStore('seen') || {};
      const fresh = list.filter((t) => !seen[`talk:${t.id}`]);
      if (!fresh.length) return;
      const keyOf = (t) => `talk:${t.id}`;
      const day = (t) => { const d = this.days.find((x) => x.date === new Date(t.start).toLocaleDateString('sv-SE', { timeZone: this.tz() })); return d ? `Day ${d.index}` : this.fmtDayShort(t.start); };
      if (fresh.length === 1) {
        const t = fresh[0];
        this.say(`🆕 New talk added: “${t.title}” – ${day(t)}, ${this.fmtTime(t.start)}, ${t.room}.`, { kind: 'talk', eventId: t.id, key: keyOf(t) });
      } else {
        const names = fresh.slice(0, 3).map((t) => `“${t.title}”`).join(', ');
        this.say(`🆕 ${fresh.length} new talks were added to the Fahrplan, e.g. ${names}.`, { kind: 'talk', eventId: fresh[0].id, key: keyOf(fresh[0]) });
        const s2 = this.clippyStore('seen') || {}; fresh.forEach((t) => (s2[keyOf(t)] = Date.now())); this.clippyStore('seen', s2);
      }
    },
    /** After login / page load: what happened since the last visit, then the next talk. */
    async clippyStartup() {
      if (!this.me) return;
      this.clippyPrefs = clippyPrefsFrom(this.clippyStore('prefs'));
      await this.loadAskPrefs();
      this.groupRead = this.clippyStore('groupRead') || {};
      const watchList = await this.loadWatch();
      this.clippy.history = this.clippyStore('history') || [];
      this.clippy.msg = null; this.clippy.queue = [];
      const last = this.clippyStore('lastVisit');
      if (last) {
        this.announceNewTalks((this.addedTalks || []).filter((t) => t.firstSeen > last));
        const seen = this.clippyStore('seen') || {};
        const joined = this.users.filter((u) => u.nick !== this.me && new Date(u.created_at.replace(' ', 'T') + 'Z').toISOString() > last && !seen[`user:${u.nick.toLowerCase()}`]);
        if (joined.length) {
          joined.forEach((u) => (seen[`user:${u.nick.toLowerCase()}`] = Date.now())); this.clippyStore('seen', seen);
          this.say(`👋 Since your last visit ${this.joinNames(joined.map((u) => u.nick))} joined the crew.`, { kind: 'user' });
        }
        this.clippyVotesSince(last);
        this.groups.forEach((g) => this.clippyAskGroup(g));
        const seenM = this.clippyStore('seen') || {};
        const found = watchList.filter((w) => w.url && w.foundAt > last && !seenM[`media:${w.eventId}`] && this.eventById[w.eventId]);
        if (found.length === 1) this.clippyMedia(found[0].eventId, found[0].url, this.eventById[found[0].eventId].title);
        else if (found.length > 1) {
          found.forEach((w) => (seenM[`media:${w.eventId}`] = Date.now())); this.clippyStore('seen', seenM);
          this.say(`📺 ${found.length} talks from your watch-later list are now on media.ccc.de, e.g. “${this.eventById[found[0].eventId].title}”.`,
            { kind: 'media', actions: [{ label: 'Show list', name: 'watch-list' }, { label: '▶ Watch first', name: 'url', arg: found[0].url }] });
        }
        const open = this.pendingSplashes.filter((x) => x.open && !seen[`splash-s:${x.id}`]);
        if (open.length) {
          open.forEach((x) => (seen[`splash-s:${x.id}`] = Date.now())); this.clippyStore('seen', seen);
          this.say(open.length === 1 ? `💡 ${open[0].author} suggested a new splash: “${open[0].text}”. Vote for it in Settings!`
            : `💡 ${open.length} splash suggestions are waiting for your vote in Settings.`, { kind: 'splash' });
        }
      } else {
        this.say(`Hi ${this.me}! I’m Clippy, your congress assistant. 📎 I’ll tell you about your next talk, walking times, new talks, new people and new splashes. Double-click me to see what I said before.`, { kind: 'info', key: 'welcome' });
      }
      this.clippyStore('lastVisit', new Date().toISOString());
      await this.clippyNextTalk(false);
      await this.clippyAsk();
    },

    // ---------- crew: plans for the day & crew events ----------
    runClippyAction(a) {
      this.clippy.historyOpen = false;
      if (this.clippy.msg?.actions?.includes(a)) this.clippyNext(); // the question is answered → let it go
      if (a.name === 'status') this.openStatus(a.arg);
      else if (a.name === 'meetup') this.openMeetupForm();
      else if (a.name === 'crew') this.view = 'crew';
      else if (a.name === 'nope-watch-off') {
        this.clippyPrefs.nopeWatch = false; this.saveClippyPrefs(); this.clippyNext();
        this.say('👍 OK, I won’t ask about watch later anymore. You can turn it back on in Settings → Clippy.', { kind: 'info', actions: [{ label: '⚙ Clippy settings', name: 'clippy-settings' }] });
      }
      else if (a.name === 'clippy-settings') { this.view = 'settings'; this.clippyNext(); this.$nextTick(() => document.getElementById('clippy-settings')?.scrollIntoView({ behavior: 'smooth' })); }
      else if (a.name === 'join') this.joinMeetup(a.arg, true).then(() => this.say('🙋 You’re in! I’ll remind you before it starts.', { kind: 'crew' }));
      else if (a.name === 'open-meetup') this.showMeetup(a.arg);
      else if (a.name === 'ask-settings') this.openAskSettings();
      else if (a.name === 'people') this.view = 'people';
      else if (a.name === 'timeline') this.view = 'timeline';
      else if (a.name === 'group') this.openGroupFor(a.arg);
      else if (a.name === 'url') window.open(a.arg, '_blank', 'noopener');
      else if (a.name === 'watch-list') { this.view = 'schedule'; this.watchOnly = true; this.day = null; }
      else if (a.name === 'watch') this.toggleWatch(a.arg, true);
      else if (a.name === 'group-open') this.openGroup(a.arg);
      else if (a.name === 'group-join') api('POST', `/api/groups/${a.arg}/join`, { nick: this.me, join: true })
        .then(() => this.loadGroups()).then(() => { this.say('🙋 You’re in the group! Open it from the talk or here.', { kind: 'group', actions: [{ label: 'Open chat', name: 'group-open', arg: a.arg }] }); });
    },
    async loadCrew(day) {
      const d = await api('GET', '/api/crew?day=' + encodeURIComponent(day || this.todayServer)).catch(() => null);
      if (d) this.crew = d;
      return d;
    },
    isMember(m) { return m.members.some((n) => n.toLowerCase() === (this.me || '').toLowerCase()); },
    async showMeetup(id) {
      this.view = 'crew';
      const m = (await this.loadCrew(this.crew.day || this.todayServer))?.meetups.find((x) => x.id === id);
      if (m) {
        const day = new Date(m.start).toLocaleDateString('sv-SE', { timeZone: this.tz() });
        if (day !== this.crew.day) await this.loadCrew(day);
      }
      this.highlightMeetup = id;
      setTimeout(() => document.getElementById('meetup-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
      setTimeout(() => (this.highlightMeetup = null), 2500);
    },
    async openStatus(focus = null) {
      const day = this.view === 'crew' && this.crew.day ? this.crew.day : this.todayServer;
      if (this.crew.day !== day) await this.loadCrew(day);
      const mine = this.myStatus || {};
      Object.assign(this.statusForm, { open: true, day, food: mine.food || '', booths: mine.booths || '', evening: mine.evening || '', note: mine.note || '', error: '' });
      this.$nextTick(() => document.querySelector(`.form-card [data-f="${focus || 'food'}"]`)?.focus());
    },
    async saveStatus() {
      const f = this.statusForm;
      f.busy = true; f.error = '';
      try {
        await api('PUT', '/api/status', { nick: this.me, day: f.day, food: f.food, booths: f.booths, evening: f.evening, note: f.note });
        f.open = false;
        await this.loadCrew(f.day);
        this.say('📎 Thanks! I told the crew about your plans.', { kind: 'crew' });
      } catch (e) { f.error = e.message; }
      finally { f.busy = false; }
    },
    openMeetupForm() {
      const d = new Date(this.serverNow + 30 * 60000);
      d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      Object.assign(this.meetupForm, { open: true, title: '', location: '', start: local, duration: 60, description: '', error: '' });
    },
    async saveMeetup() {
      const f = this.meetupForm;
      f.busy = true; f.error = '';
      try {
        const { id } = await api('POST', '/api/meetups', { nick: this.me, title: f.title, location: f.location, description: f.description,
          start: new Date(f.start).toISOString(), duration: f.duration });
        f.open = false;
        this.say(`📣 I let everyone know about “${f.title}”. Let’s see who joins!`, { kind: 'crew' });
        await this.showMeetup(id);
      } catch (e) { f.error = e.message; }
      finally { f.busy = false; }
    },
    async joinMeetup(id, join) {
      await api('POST', `/api/meetups/${id}/join`, { nick: this.me, join }).catch((e) => alert(e.message));
      await this.loadCrew(this.crew.day || this.todayServer);
    },
    async cancelMeetup(m) {
      if (!confirm(`Cancel “${m.title}”? Everyone who joined gets a notification.`)) return;
      await api('DELETE', `/api/meetups/${m.id}?nick=${encodeURIComponent(this.me)}`).catch((e) => alert(e.message));
      await this.loadCrew(this.crew.day);
    },
    /** Live crew updates from others → refresh + a note from Clippy. */
    async onCrewEvent(d) {
      const wasMember = d.id && this.crew.meetups.find((m) => m.id === d.id && this.isMember(m));
      await this.loadCrew(this.crew.day || this.todayServer);
      if (!this.me) return;
      const me = this.me.toLowerCase();
      if (d.event === 'status' && d.nick.toLowerCase() !== me && d.day === this.todayServer) {
        const data = d.day === this.crew.day ? this.crew : await api('GET', '/api/crew?day=' + d.day).catch(() => null);
        const st = data?.statuses.find((x) => x.nick.toLowerCase() === d.nick.toLowerCase());
        if (!st) return;
        const parts = [st.food && `🍜 ${st.food}`, st.booths && `🎪 ${st.booths}`, st.evening && `🌙 ${st.evening}`, st.note && `💬 ${st.note}`].filter(Boolean).join(' · ');
        this.say(`🗓 ${st.nick} shared their plans for today: ${parts}`, { kind: 'crew', key: `status:${st.nick}:${st.updatedAt}`, actions: [{ label: 'Open Crew', name: 'crew' }] });
      } else if (d.event === 'meetup' && d.by.toLowerCase() !== me) {
        const when = new Date(d.start).toLocaleDateString('sv-SE', { timeZone: this.tz() }) === this.todayServer ? this.fmtTime(d.start) : `${this.fmtDayShort(d.start)}, ${this.fmtTime(d.start)}`;
        this.say(`📣 ${d.by} proposes “${d.title}” – ${when}${d.location ? ' at ' + d.location : ''}. Want to join?`,
          { kind: 'crew', key: `meetup:${d.id}`, actions: [{ label: '🙋 Join', name: 'join', arg: d.id }, { label: 'Details', name: 'open-meetup', arg: d.id }] });
      } else if (d.event === 'join' && d.by.toLowerCase() === me && d.nick.toLowerCase() !== me) {
        this.say(`🙋 ${d.nick} joins your “${d.title}”!`, { kind: 'crew', key: `join:${d.id}:${d.nick}`, actions: [{ label: 'Details', name: 'open-meetup', arg: d.id }] });
      } else if (d.event === 'cancel' && wasMember && d.by.toLowerCase() !== me) {
        this.say(`❌ “${d.title}” was cancelled by ${d.by}.`, { kind: 'crew', key: `cancel:${d.id}` });
      }
    },
    async loadAskPrefs() {
      if (!this.me) return;
      const r = await api('GET', '/api/asks?nick=' + encodeURIComponent(this.me)).catch(() => null);
      if (r?.prefs) this.askPrefs = r.prefs;
    },
    async saveAskPrefs() {
      const r = await api('PUT', '/api/asks', { nick: this.me, prefs: this.askPrefs }).catch((e) => { alert(e.message); return null; });
      if (r?.prefs) this.askPrefs = r.prefs;
      this.askSaved = true;
      clearTimeout(this._askSavedT); this._askSavedT = setTimeout(() => (this.askSaved = false), 1800);
    },
    resetAskPrefs() { this.askPrefs = JSON.parse(JSON.stringify(ASK_DEFAULTS)); this.saveAskPrefs(); },
    openAskSettings() {
      this.view = 'settings';
      setTimeout(() => document.getElementById('ask-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    },
    /** Clippy asks for your plans on congress days – which questions and when is configured in Settings. */
    async clippyAsk() {
      if (!this.me) return;
      const today = this.todayServer;
      const day = this.days.find((d) => d.date === today);
      if (!day) return; // only on congress days
      const [h, m] = new Date(this.serverNow).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: this.tz() }).split(':').map(Number);
      const mins = h * 60 + m;
      const seen = this.clippyStore('seen') || {};
      const p = this.askPrefs;
      if (!p.enabled) return;
      const toMin = (t) => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
      const due = ASK_QUESTIONS.map((q) => q.key)
        .filter((k) => p[k].on && mins >= toMin(p[k].time) && mins < toMin(p[k].time) + ASK_WINDOW && !seen[`ask:${today}:${k}`]);
      if (!due.length) return;
      const data = this.crew.day === today ? this.crew : await api('GET', '/api/crew?day=' + today).catch(() => null);
      if (!data) return;
      const mine = data.statuses.find((x) => x.nick.toLowerCase() === this.me.toLowerCase()) || {};
      const share = { label: 'Share my plans', name: 'status' };
      const cfg = { label: '⚙', name: 'ask-settings' };
      if (due.includes('morning') && !mine.updatedAt) {
        this.say(`☀️ Good morning, ${this.me}! It looks like it’s Day ${day.index} of the congress. What are you up to today? Tell the crew where you’ll eat, which assemblies & booths you want to visit and whether you have plans for tonight.`,
          { kind: 'ask', key: `ask:${today}:morning`, actions: [share, { label: 'Propose an event', name: 'meetup' }, cfg] });
      } else if (due.includes('lunch') && !mine.food) {
        this.say('🍜 It looks like it’s lunchtime! Where are you going to eat? Maybe someone wants to join you.',
          { kind: 'ask', key: `ask:${today}:lunch`, actions: [{ label: 'Tell the crew', name: 'status', arg: 'food' }, { label: 'Propose a food run', name: 'meetup' }, cfg] });
      } else if (due.includes('evening') && !mine.evening) {
        this.say('🌙 Any plans for tonight? Let the others know – or propose something they can join.',
          { kind: 'ask', key: `ask:${today}:evening`, actions: [{ label: 'Share my evening', name: 'status', arg: 'evening' }, { label: 'Propose an event', name: 'meetup' }, cfg] });
      }
    },

    // ---------- splash texts ----------
    async loadSplashes() {
      this.splashData = await api('GET', '/api/splashes');
      if (!this.splash || !this.approvedSplashes.some((x) => x.text === this.splash)) this.nextSplash();
    },
    nextSplash() {
      const all = this.approvedSplashes.map((x) => x.text);
      const pool = all.length > 1 ? all.filter((t) => t !== this.splash) : all;
      this.splash = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    },
    async suggestSplash() {
      this.splashErr = ''; this.splashMsg = '';
      try {
        await api('POST', '/api/splashes', { nick: this.me, text: this.splashInput });
        this.splashMsg = `✓ Suggested – now the others can vote for “${this.splashInput.trim()}”.`;
        this.splashInput = '';
        await this.loadSplashes();
      } catch (e) { this.splashErr = e.message; }
    },
    async voteSplash(sp, v) {
      this.splashErr = ''; this.splashMsg = '';
      try {
        const r = await api('POST', `/api/splashes/${sp.id}/vote`, { nick: this.me, vote: sp.myVote === v ? 0 : v });
        if (r.status === 'approved') this.splashMsg = `🎉 “${sp.text}” made it into the rotation!`;
        await this.loadSplashes();
      } catch (e) { this.splashErr = e.message; }
    },
    async withdrawSplash(sp) {
      await api('DELETE', `/api/splashes/${sp.id}?nick=${encodeURIComponent(this.me)}`).catch((e) => (this.splashErr = e.message));
      await this.loadSplashes();
    },

    // ---------- notifications ----------
    async notifInit() {
      const n = this.notif;
      n.supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
      if (!n.supported) return;
      n.permission = Notification.permission;
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      n.subscribed = !!sub && n.permission === 'granted';
      n.endpoint = sub?.endpoint || null;
      if (n.subscribed && this.me) this.syncSubscription(sub);
    },
    async syncSubscription(sub) {
      sub ??= await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (!sub) { this.notif.subscribed = false; return; }
      await api('POST', '/api/push/subscribe', {
        nick: this.me, subscription: sub.toJSON(), lead: this.notif.lead, includeThinking: this.notif.includeThinking, asks: true,
      });
    },
    async enableNotifications() {
      const n = this.notif;
      n.busy = true; n.error = ''; n.msg = '';
      try {
        n.permission = await Notification.requestPermission();
        if (n.permission !== 'granted') throw new Error('Permission was not granted.');
        const reg = await navigator.serviceWorker.ready;
        const { publicKey } = await api('GET', '/api/push/key');
        const sub = await reg.pushManager.getSubscription() ||
          await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
        await this.syncSubscription(sub);
        n.subscribed = true; n.endpoint = sub.endpoint;
        n.msg = '✓ Notifications are on for this device.';
      } catch (e) { n.error = e.message; }
      finally { n.busy = false; }
    },
    async disableNotifications() {
      const n = this.notif;
      n.busy = true; n.error = ''; n.msg = '';
      try {
        const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
        if (sub) { await api('POST', '/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
        n.subscribed = false; n.endpoint = null;
        n.msg = 'Notifications are off for this device.';
      } catch (e) { n.error = e.message; }
      finally { n.busy = false; }
    },
    async saveNotifPrefs() {
      store.set('notifLead', String(this.notif.lead));
      store.set('notifThinking', this.notif.includeThinking ? '1' : null);
      if (this.notif.subscribed) await this.syncSubscription().catch((e) => (this.notif.error = e.message));
    },
    async testNotification() {
      const n = this.notif;
      n.busy = true; n.error = ''; n.msg = '';
      try {
        await api('POST', '/api/push/test', { endpoint: n.endpoint });
        n.msg = 'Test sent – it should appear in a few seconds.';
      } catch (e) { n.error = e.message; }
      finally { n.busy = false; }
    },
    async openNext(eventId = null) {
      this.nextCard = null;
      this.nextOpen = true;
      const qs = new URLSearchParams({ nick: this.me });
      if (eventId) qs.set('event', eventId);
      if (this.notif.includeThinking) qs.set('thinking', '1');
      try {
        const info = await api('GET', '/api/next?' + qs);
        if (info.now) this.clockOffset = Date.parse(info.now) - Date.now();
        this.nowTick = Date.now();
        this.nextCard = info;
      } catch (e) { this.nextCard = { event: null }; }
    },
    fmtDuration(min) {
      if (min < 60) return `${min} min`;
      const h = Math.floor(min / 60), m = min % 60;
      return h < 24 ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${Math.round(h / 24)} days`;
    },
    fmtDayShort(iso) { return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: this.tz() }); },

    /** Called on every page load (after login): show the setup dialog until both are done or "don't ask again". */
    setupMaybeShow() {
      if (!this.me || store.get('setupNever') === '1') return;
      // give the browser a moment: the install prompt and the push state arrive asynchronously
      setTimeout(() => { if (!this.setupAllDone) this.setup.open = true; }, 1800);
    },
    setupLater() {
      if (this.setup.never) store.set('setupNever', '1');
      this.setup.open = false;
    },
    setupCheckDone() {
      if (this.setupAllDone) setTimeout(() => { this.setup.open = false; this.say('✅ All set! I’ll notify you before your talks and when the crew plans something.', { kind: 'info' }); }, 900);
    },

    async install() {
      if (!this.installPrompt) return;
      this.installPrompt.prompt();
      const { outcome } = await this.installPrompt.userChoice;
      if (outcome === 'accepted') this.installed = true;
      this.installPrompt = null;
      this.setupCheckDone();
    },

    applyTheme() {
      const root = document.documentElement;
      const bar = { default: '#0f1115', rainbow: '#120f1a', trans: '#ffffff', rosa: '#fff0f6', metal: '#2b2e33',
        cyber: '#0a0216', matrix: '#000000', glass: '#eef2f8', kirby: '#bfe6ff', teto: '#3a2a30', celeste: '#141b2e' }[this.theme] || '#0f1115';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
      root.dataset.theme = this.theme;
      root.dataset.motion = this.motionOn ? 'on' : 'off';
      store.set('theme', this.theme);
      store.set('motion', this.motionOn ? 'on' : 'off');
      if (this.theme === 'matrix' && this.motionOn) matrixFx.start(); else matrixFx.stop();
      if (this.theme === 'celeste' && this.motionOn) celesteFx.start(); else celesteFx.stop();
    },

    toggleTrack(name) {
      const i = this.tracksSel.indexOf(name);
      i >= 0 ? this.tracksSel.splice(i, 1) : this.tracksSel.push(name);
    },
    trackColor(name) { return this.trackList.find((t) => t.name === name)?.color || 'var(--muted)'; },

    tlX(iso) { return ((Date.parse(iso) - this.tlRange.start) / 60000) * TL_PX_PER_MIN; },
    tlIsSelected(nick) { return this.tlPeople === null || this.tlPeople.includes(nick.toLowerCase()); },
    tlToggle(nick) {
      const all = this.users.map((u) => u.nick.toLowerCase());
      const cur = new Set(this.tlPeople ?? all);
      const k = nick.toLowerCase();
      cur.has(k) ? cur.delete(k) : cur.add(k);
      this.tlPeople = [...cur];
    },
    tlSetAll(on) { this.tlPeople = on ? null : []; },

    async loadSchedule() {
      const s = await api('GET', '/api/schedule');
      if (s.serverNow) this.clockOffset = Date.parse(s.serverNow) - Date.now();
      Object.assign(this, { conf: s.conference, events: s.events, fetchedAt: s.fetchedAt, scheduleError: s.error });
      this.addedTalks = s.added || [];
      if (this.day && !this.days.some((d) => d.date === this.day)) this.day = null;
    },
    async loadUsers() {
      const prev = this.users.length ? new Set(this.users.map((u) => u.nick.toLowerCase())) : null;
      this.users = await api('GET', '/api/users');
      if (prev && this.me) {
        for (const u of this.users) {
          if (!prev.has(u.nick.toLowerCase()) && u.nick !== this.me) this.say(`👋 ${u.nick} just joined the crew!`, { kind: 'user', key: `user:${u.nick.toLowerCase()}` });
        }
      }
    },
    async loadVotes() { this.votes = await api('GET', '/api/votes'); },

    connect() {
      const es = new EventSource('/api/stream');
      es.onopen = () => { this.live = true; this.loadVotes(); this.loadUsers(); this.loadGroups(); }; // resync after reconnect
      es.onerror = () => { this.live = false; };
      es.addEventListener('vote', (e) => {
        const v = JSON.parse(e.data);
        if (v.nick !== this.me) { this.applyVote(v); this.clippyVoteNote(v); }
      });
      es.addEventListener('users', () => this.loadUsers());
      es.addEventListener('schedule', async (e) => {
        await this.loadSchedule();
        const d = JSON.parse(e.data || '{}');
        if (d.added?.length && this.me) this.announceNewTalks(d.added);
      });
      es.addEventListener('crew', (e) => this.onCrewEvent(JSON.parse(e.data)));
      es.addEventListener('groups', (e) => this.onGroupEvent(JSON.parse(e.data)));
      es.addEventListener('media', (e) => {
        const d = JSON.parse(e.data);
        this.media[d.eventId] = { url: d.url, thumb: d.thumb, foundAt: d.foundAt };
        if (this.me && this.watch[d.eventId]) this.clippyMedia(d.eventId, d.url, d.title);
      });
      es.addEventListener('splashes', async (e) => {
        const d = JSON.parse(e.data);
        await this.loadSplashes();
        if (d.event === 'approved' && d.text) {
          this.splash = d.text; // a freshly voted-in splash pops up for everyone
          if (this.me) this.say(`✨ New splash in the rotation: “${d.text}”${d.author ? ` (by ${d.author})` : ''}`, { kind: 'splash', key: `splash-a:${d.id}` });
        }
        if (d.event === 'suggested' && this.me && d.author !== this.me) {
          this.say(`💡 ${d.author} suggested a new splash${d.text ? `: “${d.text}”` : ''}. Vote for it in Settings!`, { kind: 'splash', key: `splash-s:${d.id}` });
        }
      });
    },

    tz() { return this.conf?.timeZone || 'Europe/Berlin'; },
    fmtTime(iso) { return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: this.tz() }); },
    fmtDay(date) { return new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); },
    fmtSlot(iso) {
      return new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: this.tz() });
    },
    fmtDateTime(iso) { return iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; },
    color(nick) {
      const c = this.colorMap[nick.toLowerCase()];
      if (c) return c;
      let h = 0;
      for (const c of nick.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360;
      return `hsl(${h} 60% 45%)`;
    },
  },

  async mounted() {
    this.applyTheme();
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installPrompt = e; });
    addEventListener('appinstalled', () => { this.installed = true; this.installPrompt = null; });
    document.documentElement.classList.add('is-busy');
    await Promise.all([this.loadSchedule(), this.loadUsers(), this.loadVotes(), this.loadSplashes(), this.loadGroups(), this.loadMedia()]).catch((e) => (this.error = e.message));
    // Make sure a remembered nick still exists on this server (e.g. after a DB reset).
    if (this.me && !this.users.some((u) => u.nick.toLowerCase() === this.me.toLowerCase())) await this.login(this.me);
    document.documentElement.classList.remove('is-busy');
    this.connect();
    setInterval(() => (this.nowTick = Date.now()), 15000);
    if (this.me) this.clippyStartup();
    this.clippyIdleJump();
    this.clippyFace();
    setInterval(() => this.clippyTick().catch(() => {}), 30000);
    addEventListener('visibilitychange', () => { if (document.hidden && this.me) this.clippyStore('lastVisit', new Date().toISOString()); });
    this.notifInit().catch(() => {});
    this.setupMaybeShow();
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data?.type !== 'show-next' || !this.me) return;
      const u = new URL(e.data.url || '/', location.origin);
      if (u.searchParams.get('ask') === 'status') { this.view = 'crew'; this.openStatus(u.searchParams.get('focus')); return; }
      if (u.searchParams.get('group')) { this.openGroup(Number(u.searchParams.get('group'))); return; }
      if (u.searchParams.get('view') === 'crew') {
        const mid = Number(u.searchParams.get('meetup'));
        if (mid) this.showMeetup(mid); else this.view = 'crew';
      } else if (e.data.eventId) this.openNext(e.data.eventId);
    });
    // opened from a notification: /?next=<event id>
    const params = new URLSearchParams(location.search);
    if (params.get('group') && this.me) { history.replaceState(null, '', location.pathname); this.openGroup(Number(params.get('group'))); }
    if (params.get('ask') === 'status' && this.me) {
      history.replaceState(null, '', location.pathname);
      this.view = 'crew';
      this.openStatus(params.get('focus'));
    }
    if (params.get('view') === 'crew' && this.me) {
      history.replaceState(null, '', location.pathname);
      if (Number(params.get('meetup'))) this.showMeetup(Number(params.get('meetup'))); else this.view = 'crew';
    }
    const nextId = params.get('next');
    if (nextId) {
      history.replaceState(null, '', location.pathname);
      if (this.me) this.openNext(nextId);
    }
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.nextOpen = false; });
  },
});

app.component('user-avatar', {
  props: { nick: String, small: Boolean, big: Boolean, huge: Boolean },
  computed: {
    url() { return this.$root.avatarUrl(this.nick); },
    bg() { return this.nick ? this.$root.color(this.nick) : 'var(--muted)'; },
  },
  template: `<span class="avatar" :class="{ small, big, huge }" :style="{ background: url ? 'var(--panel2)' : bg }">
    <img v-if="url" :src="url" alt="" loading="lazy"><template v-else>{{ (nick || '?')[0] }}</template></span>`,
});

app.mount('#app');

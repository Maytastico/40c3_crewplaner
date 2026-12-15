# Fahrplan Picker 🗓️

A small self-hosted web app to plan the **40C3** (Chaos Communication Congress 2026) Fahrplan together with friends.

* Log in with just a **nickname**, no passwords
* Mark each talk as **✅ Going for sure**, **🤔 Thinking about going** or **❌ Decided not to go** (click again to clear)
* See everyone else's choices on every talk, plus a **People** overview per person
* **Live updates**: other people's picks show up instantly (Server-Sent Events)
* Filters: day, track, search, "my picks", "picked by anyone", "I haven't decided"
* Warns you when a talk overlaps one you're "going" to

Stack: Node 22 + Express, Vue 3 (no build step), SQLite (`node:sqlite`, so there are no native deps), Docker.

## Run

```bash
docker compose up -d --build
# → http://localhost:3000
```

Data (SQLite DB + cached Fahrplan) lives in the `picker-data` volume.

## Configuration (environment variables)

| Variable          | Default                                                                 | Notes |
|-------------------|-------------------------------------------------------------------------|-------|
| `SCHEDULE_URL`    | `https://api.events.ccc.de/congress/2026/schedule.json`                 | Official merged 40C3 schedule (any frab / pretalx / C3VOC `schedule.json` works) |
| `SCHEDULE_SCOPE`  | `all`                                                                   | `all` = load curated talks, assembly events and self-organized sessions (filter in the UI); `main` = load only curated talks |
| `SCHEDULE_FILE`   | –                                                                       | Use a local JSON file instead of the URL |
| `REFRESH_MINUTES` | `15`                                                                    | How often the Fahrplan is re-fetched (`0` = never) |
| `PORT`            | `3000`                                                                  | |
| `DATA_DIR`        | `/data`                                                                 | |

If a fetch fails, the last successfully fetched copy (in `/data/schedule-cache.json`) is used and a banner is shown.
Votes are stored by event **GUID**, so they survive Fahrplan updates.

### Where the data comes from
The 2026 Fahrplan site (fahrplan.events.ccc.de) has no JSON export of its own. The official data is the merged
schedule at `api.events.ccc.de`, which also contains community stages and assemblies.
The UI offers the same filters as the Fahrplan site: curated / assemblies / self-organized,
recorded / not recorded, days and (coloured) tracks. Curated = rooms run by the CCC assembly,
assembly events = from an assembly's own call (have an `origin_url`), self-organized = created in the Hub.
To test offline: `SCHEDULE_FILE=./sample-schedule.json npm start` (the sample file holds made-up talks).

## Run without Docker

```bash
npm install
npm start
```

## API

| Method | Path            | Body |
|--------|-----------------|------|
| GET    | `/api/schedule` | – |
| GET    | `/api/users`    | – |
| POST   | `/api/users`    | `{ "nick": "alice" }` |
| GET    | `/api/votes`    | – |
| PUT    | `/api/votes`    | `{ "nick", "eventId", "status": "going" \| "thinking" \| "not_going" \| null }` |
| GET    | `/api/stream`   | SSE stream of `vote`, `users`, `schedule` events |

## Security note
There is no authentication by design: anyone who can reach the app can act as any nickname.
Run it on a trusted network, or put it behind a reverse proxy with basic auth if it's on the internet.

## Running as a different user (`user:` in docker-compose)
The image runs as the `node` user (uid 1000) by default. If you set `user: "UID:GID"` in `docker-compose.yml`
and the volume already holds files created by another uid, give the volume to the new user once:

```bash
docker compose run --rm --user root fahrplan-picker chown -R UID:GID /data
```

## Themes
Settings → Theme: Default, Rainbow (LGBTQIA+), Trans, Rosa, Metal, Cyber, Matrix, iOS Glass, Kirby, Teto, Celeste.
The choice is stored per browser. "Background animations" can be switched off (it is off by default
when the OS asks for reduced motion).

The Kirby theme uses the cursor set in `public/themes/kirby/` (converted from the `.ani`/`.cur` files to PNG;
browsers can't show `.ani` cursors, so each cursor uses its first frame). `run.png` is the walking animation from
`Kirby Normal.ani`. See `public/themes/kirby/CURSORS-README.txt` for the source of the set.

## Profile pictures
Settings → Profile picture:
* **Create** – an emoji or a Kirby pose on a background colour of your choice
* **Upload** – any image; the browser crops it to a square (with zoom) and scales it to 256×256 px
* **From link** – paste an image URL; the server downloads it (max. 5 MB, PNG/JPEG/WebP/GIF only).
  Links to private/local network addresses are refused, so the feature can't be used to probe your LAN.

Pictures are stored in the SQLite database (`/data/picker.db`) and shown everywhere a nickname appears.

## Install as an app (PWA)
The app has a web manifest, icons and a service worker, so it can be added to the home screen
(Android/Chrome: "Install app", iPhone/Safari: Share → "Add to Home Screen"). Once installed it opens
full-screen and still shows the last loaded schedule and picks when you're offline.

**Browsers only offer installation over HTTPS** (or on `localhost`) – see the next section.

## HTTPS (included)
`docker-compose.yml` runs [Caddy](https://caddyserver.com) in front of the app. It gets a free Let's Encrypt
certificate, renews it automatically and redirects `http://` to `https://`.

1. **DNS:** create an A record (and AAAA for IPv6) for your domain, e.g. `fahrplan.maytastix.de` → your server's IP.
2. **Ports:** 80 and 443 must be free on the server and open in the firewall
   (`sudo ss -tlnp | grep -E ':(80|443) '` must show nothing; e.g. `sudo ufw allow 80,443/tcp`).
3. **Config:** `cp .env.example .env` and set `DOMAIN` and `ACME_EMAIL`.
4. **Start:** `docker compose up -d --build`, then watch `docker compose logs -f caddy` until it reports
   `certificate obtained successfully`. Open `https://<DOMAIN>`.

Port 3000 is now only bound to `127.0.0.1`, so the app is no longer reachable unencrypted from outside.

**Ports 80/443 already used** (e.g. another website or nginx on the server)? Remove the `caddy` service and
add the app to the existing proxy instead. nginx example:

```nginx
server {
    server_name fahrplan.maytastix.de;
    listen 443 ssl http2;   # certificate e.g. via certbot
    location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; }
    location /api/stream { proxy_pass http://127.0.0.1:3000; proxy_buffering off; proxy_read_timeout 1h; }
}
```

## Notifications
Settings → Notifications → **Enable** (per device). A few minutes before each talk you marked ✅ Going
(optionally also 🤔 Thinking) you get a push notification with the time, the room, where it is and the walking
time from your previous talk. It works while the app is closed. Tapping it opens the **Next up** card
(countdown, room, walking time, "leave in … min", friends who are going, what comes after, your vote buttons).
The ⏭ chip in the header opens the same card.

* Default reminder: **5 minutes** before (3–20 selectable). If the walk from your previous talk takes longer,
  the reminder comes early enough (walking time + 1 min).
* Needs **HTTPS**. On iPhone/iPad (iOS 16.4+) only in the app added to the home screen.
* Push keys (VAPID) are generated on first start and stored in `/data/vapid.json` – keep the volume, otherwise
  every device has to enable notifications again.
* **Walking times** are an estimate from the room descriptions in the Fahrplan (same hall wing 3 min, other wing
  6 min, +1 per floor). Put real values into `/data/walking-times.json` to override them:
  `{"access|distribute": 4, "access|modify": 7}` (room names as in the Fahrplan, either order).
* Debugging: `PUSH_DRY_RUN=1` logs notifications instead of sending them, `TIME_TRAVEL_MS=<ms>` shifts the
  server clock (e.g. to pretend it's Congress day 1).

## Splash texts
Like the yellow text on Minecraft's title screen: a random splash pulses next to the logo (click it for another).
It starts with *Hack The World*, *Trans Rights*, *40c3 ftw.*, *kirby loves you* and *Hackers will be Hackers*.

Settings → Splash texts: anyone can suggest one (2–40 characters, max. 5 waiting per person). Others vote 👍/👎;
a ⬤ badge on "Settings" shows suggestions you haven't voted on yet. When 👍 minus 👎 reaches the threshold the
splash joins the rotation and pops up for everyone immediately; at the same number of net 👎 it is dropped.
Authors can't vote for their own suggestion but can withdraw it.

* Threshold: `SPLASH_VOTES_NEEDED` (default `2`; automatically lower if there are fewer other users).

## App name
Installed app and window title: **Mays 40c3 Planer**; under the home-screen icon the shorter **Mays Planer**.
In the header the name shortens with the screen width: *Mays 40c3 Planer* → *Mays Planer* → *40c3*.

## Clippy 📎
Clippy sits in the header and tells you in a speech bubble:
* your **next talk** (time, room, where it is, who else is going) and the **walking time** from your previous talk
* a reminder right before it starts ("It looks like … is about to start!"), early enough for the walk
* when someone **new joined**
* when a **splash** was suggested or voted into the rotation
* when **new talks** appear in the Fahrplan (the server remembers known talks in the database and compares on
  every refresh; on the very first start nothing is announced)

On opening the app Clippy also sums up what happened since your last visit. Click Clippy for the next note or,
if there is none, your next talk. **Double-click** shows the history (kept per browser and nickname);
notes about a talk open its "Next up" card.

Clippy blinks and moves his eyebrows at random moments. The figure is split into layers
(`public/clippy/body.png`, `eye-l/-r.png`, `brow-l/-r.png`, cut from `public/clippy.png`) that are animated separately.

**Settings → Clippy** (saved per browser and nickname): show/hide Clippy, open the bubble or only show a red dot,
close the bubble after 6/11/20/40 s or never, sway/hop/blink on or off, and which topics he talks about (next talk,
same picks, crew plans, groups, chat, recordings, new talks, new people, splashes). Muted topics still go into the
history. The speech bubble is kept inside the window wherever Clippy ends up in the wrapping header.

## Crew: plans for the day & crew events
The **Crew** tab shows what everyone is up to on a day – 🍜 food, 🎪 assemblies & booths, 🌙 tonight, 💬 anything else –
and the **crew events** people proposed (food run, booth tour, late-night session…), with a one-tap **Join**.

* **Clippy asks** about your plans on congress days – morning (“What are you up to today?”), lunch (“Where are you
  going to eat?”) and evening (“Any plans for tonight?”). A question is skipped if you've already shared that part.
* **Configurable per person** in Settings → *Clippy's questions*: a master switch, each question on/off with its own
  time (defaults 09:00 / 12:00 / 17:30; a question stays due for 2.5 h), and whether it also comes as a **push
  notification**. The settings are stored on the server, so they apply to all your devices, in the app and for push.
  The ⚙ button on each question jumps there.
* Sharing your plans sends a **push notification to everyone else** (max. one per person every 10 minutes) and a
  note from Clippy to whoever has the app open.
* Proposing a crew event notifies everyone; when someone joins, the organiser is notified; members get a reminder
  before it starts (same lead time as for talks); cancelling notifies the members.

## Setup prompt
After signing in, a small dialog offers to **install the app** and to **turn on notifications** – on every visit
until both are done, unless "Don't ask again" is ticked. Only what's possible on the device is offered (install via
the browser prompt or, on iPhone/iPad, with instructions; notifications only if the browser hasn't blocked them).

## Shared picks
Clippy tells you when someone else marks a talk as ✅/🤔 that you're also going to or thinking about – live, and as a
summary of what happened since your last visit. In **People** each person's picks are collapsible per status;
clicking a talk opens its card, where you can pick it yourself (and see/start its group).

## Groups for a talk
Start a group for a talk from the **Timeline** (click a block → "👥 Create group"), the talk card, or Clippy.
A group has members, a **chat** and shared **notes** (slides, Q&A questions, links…; everyone edits their own).
* Everyone who picked the talk gets a push and Clippy asks “Want to join?”; Clippy also asks when you pick a talk that
  already has a group.
* Chat messages are live; members who aren't looking get a push (at most one per group every 5 minutes) and a short
  note from Clippy. A • on the group button marks unread messages.
* Talks with a group show "👥 Group · n" in the schedule and a 👥 in the timeline.

## Watch later (media.ccc.de)
Every talk has a **📺 Later** button (schedule, timeline, talk card). Marked talks get a link to the
[media.ccc.de](https://media.ccc.de/) search for their title, and the "📺 Watch later" filter shows your list.
Optionally (Settings → Clippy, off by default) Clippy offers to add a recorded talk when you say ❌ "Nope";
the offer has a "Don't ask again" button.

The server looks for the recordings itself via the media.ccc.de API (`/public/events/search?q=<title>`): right after
the talk ends, then every 20 minutes for 2 days, every 2 h up to 2 weeks, then twice a day. A result counts only if it
has the same event GUID, or the same title **and** belongs to this congress (other years' "Infrastructure Review"
don't count), and has a video file. When found, everyone who marked the talk gets a push and a note from Clippy, and
the link turns into "▶ Watch on media.ccc.de".

| Variable | Default | |
|---|---|---|
| `MEDIA_CHECK_MINUTES` | `20` | check interval during the first 2 days after a talk |
| `MEDIA_API_BASE` | `https://api.media.ccc.de` | API base (for testing) |

The Teto theme (`public/themes/teto/`) uses the provided pixel art: the two-frame singing sprite dances back and forth
on a dance floor under the navigation, baguettes drift up through the background (static when animations are off).

The Celeste theme (`public/themes/celeste/`) uses the provided Madeline sprite (two run frames + one jump frame derived
from it) and the four mountain layers cut out of the provided dusk picture (`mountains-1..4.png`, mirrored so they tile).
Madeline runs along the bottom of the header, jumps over spikes and rocks, grabs strawberries/crystals on the way and
can be tapped to jump; while she is in the air the mountain layers rush past with parallax. The engine is `celesteFx`
in `app.js` (requestAnimationFrame, paused in background tabs, off when animations are off). The shark with the
trans-flag trail, the spikes, rock, strawberry and crystal are original pixel art drawn for this app.

## Import from Halfnarp
Settings → *Import from Halfnarp*: drop the **40C3.ics** you can download on halfnarp.events.ccc.de (or paste it), the
JSON from halfnarp's “my-preferences”, or just a list of talk titles / links. Talks are matched by pretalx talk code,
link, GUID, numeric id (ambiguous ids prefer the curated talk) and finally by title (≈ marks a similar-title match).
A preview shows what was found and what not; talks you already picked are kept unless you tick “also change…”.
Imported talks become ✅ Going or 🤔 Maybe – your choice.

# ALPHA MUSCLES

**BUILD YOUR BODY. MASTER YOUR MIND. BECOME ALPHA.**

A mobile-first, red-and-black full-stack fitness and bodybuilding app with four training paths (Beginner, Intermediate, Advanced, Professional), the ALPHA AI personal trainer, workout logging, nutrition tracking, progress analytics and gamification.

## Quick start

Requires **Node.js 22.5+** (it uses the built-in `node:sqlite` module, so there is no separate database server).

```bash
npm install
npm run build      # build the React client into client/dist
npm start          # serve API + client on http://localhost:3000
```

Development (two terminals, hot reload):

```bash
npm run dev:server   # API on :3000
npm run dev:client   # Vite on :5173, proxies /api to :3000
```

Tests (API integration tests against a temporary database):

```bash
npm test
```

## Deploy to Render (use it on your phone)

The repository includes a Render Blueprint (`render.yaml`), so deploying takes a few clicks:

1. Sign in at [render.com](https://render.com) with GitHub and allow Render to access this repository.
2. Click **New + → Blueprint**, choose this repository, then click **Apply**.
3. Wait for the first build (a few minutes). Render gives you an `https://alpha-muscles-….onrender.com` address.
4. Open that address on your phone and use **Add to Home Screen** (Safari: Share button; Chrome: ⋮ menu) to install it like an app.

Every push to `main` redeploys automatically.

**Free plan limits:** the app sleeps after about 15 minutes without visitors, and the next visit takes up to a minute to wake it. The free plan also has no permanent storage, so **accounts and workouts are deleted whenever the app restarts or redeploys**. To keep data, move to the Starter plan with a disk: follow the three steps in the comments in `render.yaml`, push, and apply the Blueprint again.

**Optional:** to let ALPHA AI use Claude, uncomment `ANTHROPIC_API_KEY` in `render.yaml` and enter your key when Render asks for it. Without it, the built-in coach is used.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` | SQLite database (`alpha.db`) and uploaded progress photos |
| `ANTHROPIC_API_KEY` | – | Optional. Enables Claude-powered conversation for ALPHA AI. Without it, ALPHA AI uses the built-in coaching engine. |
| `COOKIE_SECURE` | `1` when `NODE_ENV=production` | Set `0` only if you serve production over plain HTTP (not recommended). Set `1` behind HTTPS. |
| `ALPHA_AI_DISABLE_LLM` | – | `1` forces the built-in engine even if a key is set |

## Design

- **Mobile only:** every screen uses the phone layout (bottom tab bar, single column, bottom-sheet dialogs). On tablets and desktops the app is shown as a centered phone-width column. The web manifest asks for portrait orientation, so it can be installed to the home screen.
- **Red and black theme:** black and charcoal surfaces with alpha-red accents and gradients.
- **3D characters (Three.js):** a realistic real-time 3D human body (natural skin, posing trunks) whose muscles grow with training level (Beginner → Intermediate → Advanced → Professional). It appears on the welcome page (level evolution picker), in onboarding, on every level page and on the dashboard ("your physique"). In muscle anatomy you tap a muscle on the 3D body to select it, and exercise pages tint the primary muscle red and secondary muscles a softer red. Drag to rotate. The 3D engine is lazy-loaded, and devices without WebGL fall back to the 2D muscle map.

### 3D body model and credits

The realistic 3D body (`client/public/models/alpha-body.glb`, about 3.4 MB) is built from **BodyParts3D, © The Database Center for Life Science, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**. It is free and needs no API key. `scripts/build-body.mjs` takes the database's full-body skin scan and the muscles under it, and writes one realistic skin mesh:

- **Muscle definition:** a morph target pulls the skin onto the muscles underneath. Beginners look like an average man; at Professional the muscle shapes show through.
- **Size:** a per-vertex growth value (stronger on shoulders, chest, arms, lats and quads, very small on the waist) lets the app grow the body for each level, blended smoothly so there are no seams.
- **Muscle groups:** every skin vertex knows which of the app's 11 muscle groups lies under it, so tapping the body selects a muscle and exercises tint the worked muscles red.

The app shows the body in a natural skin tone with black posing trunks. If the model can't load, it falls back to the simple procedural figure.

The credit is shown on the welcome page, the anatomy page and in Settings → About.

To rebuild the model, get the files from the [BodyParts3D archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html): unzip `isa_BP3D_4.0_obj_99.zip` into `<dir>/obj`, add `FJ2810.obj` (the skin) from `partof_BP3D_4.0_obj_99.zip`, and put `isa_element_parts.txt` and `partof_element_parts.txt` in `<dir>`. Then run:

```bash
node scripts/build-body.mjs <dir>
```

## Features

- **Accounts and security:** scrypt password hashing; random session tokens stored hashed; httpOnly SameSite cookies; a CSRF header check on every write; rate limits on login, registration and AI chat; a Content Security Policy and other security headers; input validation with zod; every query is scoped to the signed-in user.
- **Onboarding:** profile, level, goal and preferences (diet, allergies, equipment, injuries). Calorie, macro and water targets are calculated with Mifflin–St Jeor.
- **Training:** 8 structured programs across 4 levels; about 60 exercises with target and secondary muscles, equipment, difficulty, instructions, common mistakes and safety tips; a scheduling calendar; a custom workout builder; live workout logging with a rest timer (sound and notification), a stopwatch, previous-session data, double-progression suggestions, PR detection (estimated 1RM), history and a calendar.
- **Level content:** lessons for each level, plus recovery/readiness monitoring (Advanced and Pro) and a pro performance dashboard with a competition countdown.
- **Muscle anatomy:** a clickable front and back body map. Pick a muscle to see the best exercises for it.
- **ALPHA AI:** answers questions using your data (plans, technique, plateaus, rest days, nutrition, motivation) and generates personalised plans that respect your equipment and injuries. **Guard rails** run before any reply: it refuses PEDs, diuretics and dehydration, very-low-calorie or starvation diets, purging, and training through pain or warning symptoms. Calorie targets are floored and deficits and surpluses are capped.
- **Nutrition:** a food database plus custom foods, 21 recipes, filtering by diet and allergens, meal logging, a water tracker, a 7-day chart and a generated weekly meal plan (swap, log or remove meals).
- **Progress:** weight and measurement logs, strength charts, check-ins, weekly muscle-volume analytics, weekly and monthly reports, and a transformation photo gallery with side-by-side comparison. Photos are private to their owner.
- **Gamification:** XP and levels, ranks, 20 badges, daily and weekly challenges checked against your real data, streaks and an opt-out leaderboard.
- **Settings:** notification preferences, kg/lb units, default rest time, password change, JSON data export and account deletion.

## Architecture

```
shared/       exercise, program, lesson and food data plus pure logic (nutrition, XP, progression, plan generator), used by server and client
server/       Express API: db.js (schema), auth.js, services.js, coach.js (ALPHA AI), routes/*
client/       React 18 + Vite SPA: pages/, components/, lib/
```

## Notes and limitations

- Exercise "demo media" consists of the 3D muscle model and SVG muscle-map illustrations plus a link to a YouTube search for demo videos. No licensed photos or videos are bundled.
- Reminders and rest-timer notifications use the browser Notification API. They fire while the app is open in a tab; there is no push server.
- The leaderboard ranks users of your own instance.
- ALPHA AI gives general fitness guidance, not medical advice.

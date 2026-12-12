import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from '../db.js';
import { createApp } from '../app.js';
import { isoDate } from '../../shared/logic.js';

process.env.ALPHA_AI_DISABLE_LLM = '1';
let server, base, tmp;

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-test-'));
  const db = openDb(':memory:');
  const app = createApp(db, { uploadDir: path.join(tmp, 'uploads'), serveClient: false });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  return async (method, url, body) => {
    const res = await fetch(base + url, {
      method, headers: { 'content-type': 'application/json', 'x-alpha-csrf': '1', ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data };
  };
}

const PROFILE = { sex: 'male', birth_year: 1995, height_cm: 180, weight_kg: 82, level: 'intermediate', goal: 'muscle', activity: 'moderate', diet: 'none', allergens: [], days_per_week: 4, equipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'], injuries: [] };

test('auth: validation, register, login, protected routes, csrf', async () => {
  const api = client();
  assert.equal((await api('GET', '/dashboard')).status, 401);
  assert.equal((await api('POST', '/auth/register', { name: 'A', email: 'bad', password: 'x' })).status, 400);
  const weak = await api('POST', '/auth/register', { name: 'Alex Stone', email: 'alex@example.com', password: 'password' });
  assert.equal(weak.status, 400);
  assert.match(weak.data.error, /number/);
  const reg = await api('POST', '/auth/register', { name: 'Alex Stone', email: 'alex@example.com', password: 'Passw0rd!' });
  assert.equal(reg.status, 201);
  assert.equal((await api('POST', '/auth/register', { name: 'Alex Stone', email: 'ALEX@example.com', password: 'Passw0rd!' })).status, 409);
  const me = await api('GET', '/auth/me');
  assert.equal(me.data.user.email, 'alex@example.com');
  assert.equal(me.data.profile.onboarded, false);

  // CSRF header required for mutations
  const raw = await fetch(base + '/auth/logout', { method: 'POST' });
  assert.equal(raw.status, 403);

  await api('POST', '/auth/logout');
  assert.equal((await api('GET', '/auth/me')).status, 401);
  assert.equal((await api('POST', '/auth/login', { email: 'alex@example.com', password: 'wrong123' })).status, 401);
  assert.equal((await api('POST', '/auth/login', { email: 'alex@example.com', password: 'Passw0rd!' })).status, 200);
});

test('full training flow: onboarding, program scheduling, workout logging, PRs, XP', async () => {
  const api = client();
  await api('POST', '/auth/register', { name: 'Sam Lifter', email: 'sam@example.com', password: 'Passw0rd1' });
  const bad = await api('PUT', '/profile', { ...PROFILE, height_cm: 50 });
  assert.equal(bad.status, 400);
  const prof = await api('PUT', '/profile', PROFILE);
  assert.equal(prof.status, 200);
  assert.equal(prof.data.profile.onboarded, true);
  assert.ok(prof.data.targets.kcal > 2000);

  const sched = await api('POST', '/training/planned/program', { programId: 'int-upper-lower', startDate: isoDate(), weeks: 2 });
  assert.equal(sched.status, 201);
  assert.equal(sched.data.scheduled, 8);

  // Workout 1
  let w = await api('POST', '/training/workouts/start', { programId: 'int-upper-lower', dayKey: 'UP' });
  assert.equal(w.status, 201);
  assert.equal((await api('POST', '/training/workouts/start', {})).status, 409);
  const id = w.data.id;
  assert.equal((await api('POST', `/training/workouts/${id}/finish`, {})).status, 400); // no sets yet
  for (const reps of [8, 8, 8, 8]) await api('POST', `/training/workouts/${id}/sets`, { exercise_id: 'barbell-bench-press', reps, weight: 80 });
  const first = await api('POST', `/training/workouts/${id}/sets`, { exercise_id: 'barbell-bench-press', reps: 8, weight: 85 });
  assert.equal(first.data.isPr, false, 'no PR without an earlier session');
  await api('DELETE', `/training/workouts/${id}/sets/${first.data.set.id}`);
  const bad2 = await api('POST', `/training/workouts/${id}/sets`, { exercise_id: 'nope', reps: 5, weight: 10 });
  assert.equal(bad2.status, 400);
  const fin = await api('POST', `/training/workouts/${id}/finish`, { notes: 'Felt strong' });
  assert.equal(fin.status, 200);
  assert.equal(fin.data.volume, 2560);
  assert.ok(fin.data.xp >= 100);
  assert.ok(fin.data.badges.some((b) => b.id === 'first-workout'));

  // Workout 2: heavier set should be a PR, and suggestion should exist
  w = await api('POST', '/training/workouts/start', { name: 'Push', exercises: [{ id: 'barbell-bench-press', sets: 3, reps: [6, 8], rest: 120 }] });
  assert.equal(w.data.exercises[0].previous.length, 4);
  assert.equal(w.data.exercises[0].suggestion.action, 'increase');
  const pr = await api('POST', `/training/workouts/${w.data.id}/sets`, { exercise_id: 'barbell-bench-press', reps: 8, weight: 82.5 });
  assert.equal(pr.data.isPr, true);
  await api('POST', `/training/workouts/${w.data.id}/finish`, {});

  const prs = await api('GET', '/training/prs');
  assert.equal(prs.data[0].exercise_id, 'barbell-bench-press');
  const hist = await api('GET', '/training/workouts');
  assert.equal(hist.data.total, 2);
  const game = await api('GET', '/game');
  assert.ok(game.data.level.xp > 200);
  assert.equal(game.data.stats.prs, 1);

  // Data isolation: another user cannot read Sam's workout
  const other = client();
  await other('POST', '/auth/register', { name: 'Eve', email: 'eve@example.com', password: 'Passw0rd1' });
  assert.equal((await other('GET', `/training/workouts/${id}`)).status, 404);
});

test('nutrition: targets, logging, water, meal plan, safety floors', async () => {
  const api = client();
  await api('POST', '/auth/register', { name: 'Nia', email: 'nia@example.com', password: 'Passw0rd1' });
  await api('PUT', '/profile', { ...PROFILE, sex: 'female', weight_kg: 50, height_cm: 155, birth_year: 1970, activity: 'sedentary', goal: 'fat_loss', diet: 'vg', allergens: ['soy'] });
  const day = await api('GET', '/nutrition/day');
  assert.ok(day.data.targets.kcal >= 1200, 'calorie floor respected');
  const log = await api('POST', '/nutrition/log', { meal: 'breakfast', food_id: 'oats', grams: 80 });
  assert.equal(log.status, 201);
  assert.equal(log.data.totals.kcal, 311);
  assert.equal((await api('POST', '/nutrition/log', { meal: 'lunch' })).status, 400);
  await api('POST', '/nutrition/water', { delta: 500 });
  const water = await api('POST', '/nutrition/water', { delta: -800 });
  assert.equal(water.data.water, 0);
  const recipes = await api('GET', '/nutrition/recipes');
  assert.ok(recipes.data.every((r) => r.flags.includes('vg') && !r.allergens.includes('soy')));
  const gen = await api('POST', '/nutrition/plan/generate', { startDate: isoDate(), days: 3 });
  assert.equal(gen.status, 201);
  const foods = await api('GET', '/nutrition/foods?q=chicken&suitable=1');
  assert.equal(foods.data.length, 0, 'chicken is not vegan');
});

test('coach: safety guard rails & plan generation', async () => {
  const api = client();
  await api('POST', '/auth/register', { name: 'Kai', email: 'kai@example.com', password: 'Passw0rd1' });
  await api('PUT', '/profile', { ...PROFILE, injuries: ['lower_back'] });
  const unsafe = await api('POST', '/coach/messages', { text: 'Give me a steroid cycle for bulking' });
  assert.equal(unsafe.data.reply.safety, true);
  const diet = await api('POST', '/coach/messages', { text: 'Can I eat 800 calories a day to cut faster?' });
  assert.equal(diet.data.reply.safety, true);
  for (const text of ['Give me a 800 calorie diet to cut fast', 'Make me a 1,000 kcal meal plan']) {
    assert.equal((await api('POST', '/coach/messages', { text })).data.reply.safety, true, text);
  }
  assert.ok(!(await api('POST', '/coach/messages', { text: 'Should I add 300 calories to bulk?' })).data.reply.safety);
  const plan = await api('POST', '/coach/messages', { text: 'Create a 4 day plan for me' });
  assert.equal(plan.data.reply.attachment.type, 'plan');
  const ids = plan.data.reply.attachment.plan.days.flatMap((d) => d.exercises.map((e) => e.id));
  assert.ok(!ids.includes('deadlift') && !ids.includes('back-squat'), 'lower-back exclusions respected');
  const tech = await api('POST', '/coach/messages', { text: 'How do I do a romanian deadlift with good form?' });
  assert.equal(tech.data.reply.attachment.id, 'romanian-deadlift');
  const msgs = await api('GET', '/coach/messages');
  assert.equal(msgs.data.items.length, 14);
  assert.equal(msgs.data.items[11].attachment.type, 'plan');
});

test('progress: body logs, check-ins, photos validation, reports, challenges', async () => {
  const api = client();
  await api('POST', '/auth/register', { name: 'Leo', email: 'leo@example.com', password: 'Passw0rd1' });
  await api('PUT', '/profile', PROFILE);
  assert.equal((await api('POST', '/progress/body', {})).status, 400);
  assert.equal((await api('POST', '/progress/body', { weight: 81.5, waist: 84 })).status, 201);
  const prof = await api('GET', '/profile');
  assert.equal(prof.data.profile.weight_kg, 81.5);
  const ck = await api('POST', '/progress/checkins', { sleep_hours: 8, sleep_quality: 5, soreness: 1, energy: 5, stress: 1 });
  assert.equal(ck.data.score, 100);
  const badImg = await api('POST', '/progress/photos', { pose: 'front', data: 'data:image/png;base64,' + Buffer.from('not an image at all'.repeat(10)).toString('base64') });
  assert.equal(badImg.status, 400);
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c50000000049454e44ae426082', 'hex');
  const ok = await api('POST', '/progress/photos', { pose: 'front', data: 'data:image/png;base64,' + png.toString('base64').padEnd(120, '=') });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  const report = await api('GET', '/progress/report?period=week');
  assert.equal(report.status, 200);
  assert.ok(Array.isArray(report.data.highlights));
  const game = await api('GET', '/game');
  const claimable = [...game.data.challenges.daily, ...game.data.challenges.weekly].find((c) => c.complete && !c.claimed);
  if (claimable) {
    assert.equal((await api('POST', '/challenges/claim', { id: claimable.id, period: claimable.period })).status, 200);
    assert.equal((await api('POST', '/challenges/claim', { id: claimable.id, period: claimable.period })).status, 409);
  }
  const lb = await api('GET', '/leaderboard?scope=all');
  assert.ok(lb.data.items.length >= 1);
  const dash = await api('GET', '/dashboard');
  assert.equal(dash.status, 200);
  assert.ok(Array.isArray(dash.data.recommendations));
  const del = await api('DELETE', '/auth/account', { password: 'Passw0rd1' });
  assert.equal(del.status, 200);
  assert.equal((await api('GET', '/auth/me')).status, 401);
});

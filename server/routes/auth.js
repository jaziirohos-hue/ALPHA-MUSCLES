import { Router } from 'express';
import { z } from 'zod';
import { hashPassword, verifyPassword, createSession, destroySession, setSessionCookie, requireAuth, rateLimit, COOKIE } from '../auth.js';
import { parse, h, HttpError } from '../http.js';
import { getProfile } from '../services.js';
import { levelFromXp } from '../../shared/logic.js';

const password = z.string().min(8, 'Password must be at least 8 characters').max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/[0-9]/, 'Password must contain a number');

export default function authRoutes(db) {
  const r = Router();
  const limiter = rateLimit({ windowMs: 15 * 60e3, max: 20, key: 'auth' });

  r.post('/register', limiter, h(async (req, res) => {
    const body = parse(z.object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
      email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
      password,
    }), req.body);
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(body.email)) throw new HttpError(409, 'An account with this email already exists.');
    const hash = await hashPassword(body.password);
    const { lastInsertRowid: id } = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)').run(body.email, body.name, hash);
    db.prepare('INSERT INTO profiles (user_id) VALUES (?)').run(id);
    setSessionCookie(res, createSession(db, Number(id)));
    res.status(201).json({ user: { id: Number(id), email: body.email, name: body.name } });
  }));

  r.post('/login', limiter, h(async (req, res) => {
    const body = parse(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address'), password: z.string().min(1, 'Password is required') }), req.body);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(body.email);
    // Always run a hash comparison to keep timing similar for unknown emails.
    const ok = user ? await verifyPassword(body.password, user.password_hash) : (await hashPassword(body.password), false);
    if (!ok) throw new HttpError(401, 'Incorrect email or password.');
    setSessionCookie(res, createSession(db, user.id));
    res.json({ user: { id: user.id, email: user.email, name: user.name } });
  }));

  r.post('/logout', (req, res) => {
    destroySession(db, req.sessionToken);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.get('/me', requireAuth, (req, res) => {
    const profile = getProfile(db, req.user.id);
    res.json({ user: req.user, profile, level: levelFromXp(profile?.xp || 0) });
  });

  r.post('/password', requireAuth, limiter, h(async (req, res) => {
    const body = parse(z.object({ current: z.string().min(1), next: password }), req.body);
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!(await verifyPassword(body.current, user.password_hash))) throw new HttpError(400, 'Current password is incorrect.');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(body.next), req.user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
    setSessionCookie(res, createSession(db, req.user.id));
    res.json({ ok: true });
  }));

  r.delete('/account', requireAuth, limiter, h(async (req, res) => {
    const body = parse(z.object({ password: z.string().min(1, 'Password is required') }), req.body);
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!(await verifyPassword(body.password, user.password_hash))) throw new HttpError(400, 'Password is incorrect.');
    req.app.locals.deleteUserFiles?.(req.user.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  }));

  return r;
}

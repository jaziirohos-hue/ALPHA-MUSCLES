import { Router } from 'express';
import { z } from 'zod';
import { parse, h } from '../http.js';
import { tx } from '../db.js';
import { rateLimit } from '../auth.js';
import { coachReply, recommendations, aiEnabled, buildContext, restRecommendation } from '../coach.js';
import { generatePlan, GOALS } from '../../shared/logic.js';
import { EQUIPMENT, MUSCLES } from '../../shared/exercises.js';
import { LEVELS } from '../../shared/programs.js';

export default function coachRoutes(db) {
  const r = Router();
  const uid = (req) => req.user.id;

  r.get('/messages', (req, res) => {
    const items = db.prepare('SELECT id, role, content, created_at FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 60').all(uid(req)).reverse();
    res.json({ items: items.map((m) => { try { const j = JSON.parse(m.content); return j && j.__alpha ? { ...m, content: j.content, attachment: j.attachment } : m; } catch { return m; } }), llm: aiEnabled() });
  });

  r.post('/messages', rateLimit({ windowMs: 60e3, max: 20, key: 'coach' }), h(async (req, res) => {
    const { text } = parse(z.object({ text: z.string().trim().min(1, 'Type a message').max(2000, 'Message is too long') }), req.body);
    const reply = await coachReply(db, uid(req), text);
    tx(db, () => {
      db.prepare('INSERT INTO ai_messages (user_id, role, content) VALUES (?, ?, ?)').run(uid(req), 'user', text);
      // Assistant messages with attachments are stored as JSON; the LLM history only sees the text.
      db.prepare('INSERT INTO ai_messages (user_id, role, content) VALUES (?, ?, ?)').run(uid(req), 'assistant', reply.attachment ? JSON.stringify({ __alpha: 1, content: reply.content, attachment: reply.attachment }) : reply.content);
    });
    res.json({ reply });
  }));

  r.delete('/messages', (req, res) => {
    db.prepare('DELETE FROM ai_messages WHERE user_id = ?').run(uid(req));
    res.json({ ok: true });
  });

  r.post('/plan', h((req, res) => {
    const body = parse(z.object({
      level: z.enum(LEVELS.map((l) => l.id)), goal: z.enum(GOALS.map((g) => g.id)),
      days: z.coerce.number().int().min(2).max(6), minutes: z.coerce.number().int().min(20).max(120),
      equipment: z.array(z.enum(EQUIPMENT)).min(1, 'Select at least one equipment type'),
      focus: z.enum(MUSCLES.map((m) => m.id)).nullable().optional(),
      injuries: z.array(z.enum(['lower_back', 'shoulder', 'knee', 'elbow', 'wrist'])).default([]),
    }), req.body);
    res.json(generatePlan(body));
  }));

  r.get('/recommendations', (req, res) => {
    const ctx = buildContext(db, uid(req));
    res.json({ items: recommendations(db, uid(req)), rest: restRecommendation(ctx) });
  });

  return r;
}

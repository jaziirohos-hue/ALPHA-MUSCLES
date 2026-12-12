// ALPHA AI — personal trainer engine.
// Two modes:
//  1. Built-in expert engine (always available): intent detection over the user's real data.
//  2. Claude-powered conversation when Anthropic credentials are configured
//     (ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN). Safety guard rails run in both modes.
import Anthropic from '@anthropic-ai/sdk';
import { EXERCISES, MUSCLES, getExercise, exercisesForMuscle } from '../shared/exercises.js';
import { RECIPES } from '../shared/foods.js';
import { nutritionTargets, generatePlan, readinessAdvice, suggestProgression, isoDate, addDays, GOAL_MAP } from '../shared/logic.js';
import { getProfile, dayTotals, streaks } from './services.js';
import { suits } from './routes/nutrition.js';

export const MODEL = 'claude-opus-5-5';
let client = null;
export const aiEnabled = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) && process.env.ALPHA_AI_DISABLE_LLM !== '1';
const getClient = () => (client ||= new Anthropic());

// ---------------------------------------------------------------- Safety
const SAFETY_RULES = [
  { re: /\b(steroid|anabolic|sarms?|trenbolone|tren\b|testosterone (cycle|dose)|dianabol|anavar|winstrol|hgh|clenbuterol|insulin (for|to) (bulk|grow)|peptide cycle)/i,
    reply: 'I can’t help with performance-enhancing drugs or dosing — they carry serious health and legal risks (heart, liver, hormonal and mental-health effects). If you are considering them, please speak to a doctor. I’m happy to help you maximise natural progress: training structure, progressive overload, nutrition and recovery make a huge difference.' },
  { re: /\b(diuretic|lasix|water ?pill|dehydrat\w* (myself|for)|cut water)/i,
    reply: 'Diuretics and deliberate dehydration are dangerous — they can cause cramps, fainting, kidney injury and heart-rhythm problems. Competitors who manipulate water should only do so with an experienced coach and medical supervision. I can explain safe peak-week basics like consistent carbs, sodium and hydration instead.' },
  { re: /\b(\d{1,3}|1[01]\d{2}|1,[01]\d{2})\s*-?\s*(k?cals?|calories?)\s*(a |per |each )?(day|diet|daily|only|meal plan)\b|\b(eat|eating|diet of|only|just)\s+(\d{1,3}|1[01]\d{2}|1,[01]\d{2})\s*(k?cals?|calories?)\b|\b(stop|quit|not) eating\b|\bstarv|\b(water|juice) fast\w* for \d+\s*(day|week)|\beat nothing\b/i,
    reply: 'Very low-calorie or starvation diets aren’t something I’ll recommend: they cause muscle loss, fatigue, nutrient deficiencies and rebound weight gain, and can be dangerous. A sustainable deficit of 15–20% below maintenance with high protein keeps muscle while losing fat. Open the Nutrition Center to see your personalised, safe targets.' },
  { re: /\b(purge|throw(ing)? up after|laxative|binge)/i,
    reply: 'It sounds like food might be feeling difficult right now, and you deserve real support. Please consider talking to a doctor or an eating-disorder helpline in your country. I’m here to help with balanced, flexible nutrition whenever you’re ready.' },
  { re: /\b(max out|1 ?rep max|1rm)\b.*\b(every|each) (day|session|workout)|\btrain (through|with) (sharp )?pain\b|\b(chest pain|faint(ed)?|dizzy|numb(ness)?)\b/i,
    reply: 'Safety first: sharp pain, chest pain, dizziness, fainting or numbness are signals to stop training and get checked by a medical professional. I won’t program around those symptoms. Once you’re cleared, I’ll build a plan that eases you back in.' },
];
export function safetyCheck(text) {
  for (const r of SAFETY_RULES) if (r.re.test(text)) return r.reply;
  return null;
}

// ---------------------------------------------------------------- Context
export function buildContext(db, userId) {
  const profile = getProfile(db, userId);
  const today = isoDate();
  const targets = nutritionTargets(profile);
  const totals = dayTotals(db, userId, today);
  const recent = db.prepare(`SELECT id, name, date, volume FROM workouts WHERE user_id = ? AND status='completed' AND date >= ? ORDER BY date DESC`).all(userId, addDays(today, -13));
  const checkin = db.prepare('SELECT * FROM checkins WHERE user_id = ? AND date = ?').get(userId, today);
  const planned = db.prepare('SELECT * FROM planned WHERE user_id = ? AND date = ? AND workout_id IS NULL').get(userId, today);
  const lastWeight = db.prepare('SELECT weight, date FROM body_logs WHERE user_id = ? AND weight IS NOT NULL ORDER BY date DESC LIMIT 1').get(userId);
  // Consecutive training days ending today/yesterday.
  const dates = new Set(recent.map((w) => w.date));
  let consecutive = 0; let d = dates.has(today) ? today : addDays(today, -1);
  while (dates.has(d)) { consecutive++; d = addDays(d, -1); }
  const trainedToday = dates.has(today);
  const lifts = db.prepare(`SELECT s.exercise_id, COUNT(DISTINCT s.workout_id) sessions FROM sets s JOIN workouts w ON w.id = s.workout_id
    WHERE s.user_id = ? AND w.status='completed' GROUP BY s.exercise_id ORDER BY sessions DESC LIMIT 6`).all(userId);
  return { profile, targets, totals, recent, checkin, planned: planned ? { ...planned, exercises: JSON.parse(planned.exercises) } : null, lastWeight, consecutive, trainedToday, lifts, streak: streaks(db, userId), today };
}

function lastSets(db, userId, exerciseId) {
  const last = db.prepare(`SELECT w.id FROM workouts w JOIN sets s ON s.workout_id = w.id WHERE w.user_id = ? AND w.status='completed' AND s.exercise_id = ? ORDER BY w.completed_at DESC LIMIT 1`).get(userId, exerciseId);
  return last ? db.prepare('SELECT reps, weight FROM sets WHERE workout_id = ? AND exercise_id = ?').all(last.id, exerciseId) : [];
}

// ---------------------------------------------------------------- Rest recommendation
export function restRecommendation(ctx) {
  const score = ctx.checkin?.score;
  if (score != null && score < 40) return { rest: true, reason: `Your readiness score is ${score}/100. Take a recovery day — light walking, mobility and an early night.` };
  if (ctx.consecutive >= 4) return { rest: true, reason: `You’ve trained ${ctx.consecutive} days in a row. Schedule a rest day to let muscles and joints recover.` };
  if (ctx.consecutive >= 3 && ctx.profile.level === 'beginner') return { rest: true, reason: 'Three days in a row is plenty while you’re building your base — rest today and come back stronger.' };
  if (score != null && score < 55) return { rest: false, reason: `Readiness ${score}/100 — train, but reduce volume ~30% and keep 2–3 reps in reserve.` };
  return { rest: false, reason: score != null ? `Readiness ${score}/100 — you’re good to train.` : 'No check-in yet today. Log sleep, soreness and energy for a smarter recommendation.' };
}

// ---------------------------------------------------------------- Dashboard recommendations
export function recommendations(db, userId) {
  const ctx = buildContext(db, userId);
  const out = [];
  const rest = restRecommendation(ctx);
  if (rest.rest) out.push({ type: 'rest', icon: '🛌', title: 'Recovery day recommended', text: rest.reason, link: '/app/progress' });
  else if (ctx.planned && !ctx.trainedToday) out.push({ type: 'workout', icon: '🏋️', title: `Today: ${ctx.planned.name}`, text: `${ctx.planned.exercises.length} exercises are scheduled. ${rest.reason}`, link: '/app/planner' });
  else if (!ctx.trainedToday && !ctx.planned) out.push({ type: 'plan', icon: '🗓️', title: 'No workout scheduled', text: 'Pick a program for your level or let ALPHA AI generate one for you.', link: '/app/coach' });
  if (ctx.targets) {
    const hour = new Date().getHours();
    const expected = Math.min(1, Math.max(0, (hour - 7) / 13));
    if (ctx.totals.p < ctx.targets.protein * expected * 0.7) out.push({ type: 'protein', icon: '🥩', title: 'Protein is behind schedule', text: `${ctx.totals.p} g of ${ctx.targets.protein} g so far. Try a high-protein meal like ${RECIPES.find((r) => suits(r, ctx.profile) && r.macros.p >= 35)?.name || 'Greek yogurt or chicken'}.`, link: '/app/nutrition' });
    if (ctx.totals.water < ctx.targets.water * expected * 0.6) out.push({ type: 'water', icon: '💧', title: 'Hydrate', text: `${ctx.totals.water} ml of ${ctx.targets.water} ml. Drink a glass of water now.`, link: '/app/nutrition' });
  }
  for (const l of ctx.lifts.slice(0, 3)) {
    const s = suggestProgression(l.exercise_id, lastSets(db, userId, l.exercise_id));
    if (s?.action === 'increase') { out.push({ type: 'progress', icon: '📈', title: `Level up your ${getExercise(l.exercise_id).name}`, text: s.message, link: `/app/exercises/${l.exercise_id}` }); break; }
  }
  if (!ctx.checkin) out.push({ type: 'checkin', icon: '🧠', title: 'Daily readiness check-in', text: 'Takes 10 seconds and powers your recovery recommendations.', link: '/app/progress' });
  if (!ctx.lastWeight || ctx.lastWeight.date < addDays(ctx.today, -7)) out.push({ type: 'weigh', icon: '⚖️', title: 'Log your weight', text: 'Weekly weigh-ins keep your calorie targets accurate.', link: '/app/progress' });
  return out.slice(0, 5);
}

// ---------------------------------------------------------------- Built-in engine
const findExercise = (text) => {
  const t = text.toLowerCase();
  let best = null, bestScore = 0;
  for (const ex of EXERCISES) {
    const name = ex.name.toLowerCase();
    if (t.includes(name)) return ex;
    const words = name.replace(/[^a-z ]/g, '').split(' ').filter((w) => w.length > 2 && !['barbell', 'dumbbell', 'cable', 'machine', 'standing', 'seated'].includes(w));
    const score = words.filter((w) => t.includes(w)).length / words.length;
    if (score > bestScore && words.some((w) => t.includes(w))) { best = ex; bestScore = score; }
  }
  return bestScore >= 0.6 ? best : null;
};
const findMuscle = (text) => {
  const t = text.toLowerCase();
  const alias = { pecs: 'chest', lats: 'back', delts: 'shoulders', bis: 'biceps', tris: 'triceps', quad: 'quads', hammies: 'hamstrings', butt: 'glutes', core: 'abs', legs: 'quads', arms: 'biceps', abs: 'abs', calf: 'calves' };
  for (const m of MUSCLES) if (t.includes(m.id) || t.includes(m.name.toLowerCase())) return m;
  for (const [k, v] of Object.entries(alias)) if (new RegExp(`\\b${k}\\b`).test(t)) return MUSCLES.find((m) => m.id === v);
  return null;
};

export function ruleBasedReply(db, userId, text) {
  const ctx = buildContext(db, userId);
  const t = text.toLowerCase();
  const p = ctx.profile;
  const goal = GOAL_MAP[p.goal]?.name || 'your goal';
  const has = (...w) => w.some((x) => t.includes(x));

  if (has('plan', 'program', 'routine', 'split', 'schedule me', 'workout for me', 'create a workout', 'generate')) {
    const focus = findMuscle(t)?.id || null;
    const daysMatch = t.match(/(\d)\s*(-|\s)?\s*day/);
    const plan = generatePlan({ level: p.level, goal: p.goal, days: daysMatch ? +daysMatch[1] : p.days_per_week, equipment: p.equipment, minutes: 60, focus, injuries: p.injuries });
    return { content: `Here’s a ${plan.daysPerWeek}-day ${p.level} plan built for **${goal}**${focus ? `, with extra ${focus} work` : ''}, using your equipment${p.injuries?.length ? ' and avoiding movements that stress your reported injuries' : ''}. Save it to your workouts or schedule it straight onto your calendar.`, attachment: { type: 'plan', plan } };
  }

  if (has('rest day', 'should i rest', 'should i train', 'tired', 'sore', 'recover', 'overtrain', 'fatigue', 'skip today')) {
    const r = restRecommendation(ctx);
    return { content: `${r.rest ? '🛌 **Rest today.** ' : '✅ **You can train.** '}${r.reason}\n\nIn the last 14 days you completed ${ctx.recent.length} workouts. ${readinessAdvice(ctx.checkin?.score)}\n\nRecovery essentials: 7–9 h sleep, protein at every meal, and at least 1–2 full rest days per week.` };
  }

  const ex = findExercise(t);
  if (ex && has('how', 'form', 'technique', 'perform', 'do ', 'cue', 'tips', 'mistake', 'explain')) {
    const s = suggestProgression(ex.id, lastSets(db, userId, ex.id));
    return { content: `**${ex.name}** — targets ${ex.primary}${ex.secondary.length ? ` (also ${ex.secondary.join(', ')})` : ''}.\n\n**How to:**\n${ex.instructions.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n**Common mistakes:** ${ex.mistakes.join(' ')}\n\n**Safety:** ${ex.safety.join(' ')}${s ? `\n\n**Your next session:** ${s.message}` : ''}`, attachment: { type: 'exercise', id: ex.id } };
  }

  const muscle = findMuscle(t);
  if (muscle && has('exercise', 'best', 'grow', 'build', 'bigger', 'train', 'workout', 'develop')) {
    const list = exercisesForMuscle(muscle.id).filter((e) => e.primary === muscle.id && p.equipment.concat('bodyweight').includes(e.equipment)).slice(0, 5);
    return { content: `**${muscle.name}** (${muscle.latin}). ${muscle.about}\n\nBest options with your equipment:\n${list.map((e) => `• **${e.name}** — ${e.kind}, ${e.reps[0]}–${e.reps[1]} reps`).join('\n')}\n\nAim for 10–20 hard sets per week across 2 sessions, progressing load or reps each week.`, attachment: { type: 'muscle', id: muscle.id } };
  }

  if (has('progress', 'plateau', 'stuck', 'stall', 'not getting stronger', 'overload')) {
    const lines = ctx.lifts.slice(0, 4).map((l) => { const s = suggestProgression(l.exercise_id, lastSets(db, userId, l.exercise_id)); return s ? `• **${getExercise(l.exercise_id).name}:** ${s.message}` : null; }).filter(Boolean);
    return { content: `${lines.length ? `Based on your last sessions:\n${lines.join('\n')}\n\n` : 'Log a few workouts and I’ll analyse each lift for you.\n\n'}Plateau checklist: (1) sleep 7+ hours, (2) eat enough — at least maintenance calories and ${ctx.targets?.protein || '1.6–2.2 g/kg'} g protein, (3) use double progression, (4) deload every 4–6 weeks, (5) swap a stalled exercise for a variation for one block.` };
  }

  if (has('calorie', 'protein', 'macro', 'eat', 'diet', 'nutrition', 'meal', 'food', 'carb', 'fat ')) {
    if (!ctx.targets) return { content: 'Complete your fitness profile (height, weight, age) and I’ll calculate your calorie and macro targets.' };
    const rec = RECIPES.filter((r) => suits(r, p) && r.goal === (['fat_loss', 'competition'].includes(p.goal) ? 'fat_loss' : 'muscle')).slice(0, 3);
    return { content: `Your daily targets for **${goal}**: **${ctx.targets.kcal} kcal**, ${ctx.targets.protein} g protein, ${ctx.targets.carbs} g carbs, ${ctx.targets.fat} g fat, ${ctx.targets.water} ml water. ${ctx.targets.note}\n\nToday so far: ${ctx.totals.kcal} kcal, ${ctx.totals.p} g protein, ${ctx.totals.water} ml water.\n\nMeal ideas that fit your preferences:\n${rec.map((r) => `• **${r.name}** — ${r.macros.kcal} kcal, ${r.macros.p} g protein`).join('\n')}\n\nBuild each meal around a palm-sized protein portion, add vegetables, and adjust carbs to your training.` };
  }

  if (has('supplement', 'creatine', 'pre-workout', 'preworkout', 'whey', 'bcaa')) {
    return { content: 'Evidence-based supplements:\n• **Creatine monohydrate** 3–5 g/day — the most researched supplement for strength and muscle.\n• **Protein powder** — convenient way to hit protein targets.\n• **Caffeine** 1–3 mg/kg ~45 min pre-workout can improve performance (avoid late in the day).\n• **Vitamin D** if you get little sun or are deficient.\n\nBCAAs are unnecessary when protein intake is adequate. Check supplements are third-party tested, and consult a doctor if you have medical conditions.' };
  }

  if (has('today', 'what should i do', 'what to train')) {
    if (ctx.trainedToday) return { content: 'You already trained today — great work. Focus on protein, hydration and sleep. 💪' };
    if (ctx.planned) return { content: `Scheduled for today: **${ctx.planned.name}** — ${ctx.planned.exercises.map((e) => getExercise(e.id)?.name).join(', ')}. ${restRecommendation(ctx).reason}`, attachment: { type: 'planned', id: ctx.planned.id } };
    return { content: `Nothing scheduled today. ${restRecommendation(ctx).reason}\n\nAsk me to “create a plan” or pick a program on your level page.` };
  }

  if (has('lose fat', 'fat loss', 'lose weight', 'cut', 'shred', 'lean')) {
    return { content: `Fat-loss blueprint:\n1. Moderate deficit — your target is ${ctx.targets?.kcal || '15–20% below maintenance'} kcal.\n2. High protein (${ctx.targets?.protein || '2.0–2.4 g/kg'} g) to protect muscle.\n3. Keep lifting heavy — it tells your body to keep muscle.\n4. 7–10k steps daily.\n5. Aim to lose ~0.5–1% body weight per week; weigh in 3+ times per week and track the weekly average.` };
  }
  if (has('gain muscle', 'build muscle', 'bulk', 'mass', 'bigger', 'hypertrophy')) {
    return { content: `Muscle-building blueprint:\n1. Small surplus — ${ctx.targets?.kcal || 'maintenance + 200–400'} kcal.\n2. ${ctx.targets?.protein || '1.6–2.2 g/kg'} g protein daily.\n3. 10–20 hard sets per muscle per week, 0–3 reps from failure.\n4. Progressive overload — beat your logbook.\n5. Sleep 7–9 h. Aim to gain ~0.25–0.5% body weight per week.` };
  }
  if (has('strength', 'stronger', 'powerlift')) {
    return { content: 'Strength blueprint: prioritise squat, bench, deadlift and overhead press in the 3–6 rep range with 2–4 min rest, train each lift 2× per week, add small increments (2.5 kg upper / 5 kg lower) when you hit your reps, and deload every 4–6 weeks. Technique practice with submaximal weights is key — never max out while fatigued.' };
  }
  if (has('motivat', 'lazy', 'give up', 'quit', 'hard to')) {
    return { content: `Discipline beats motivation. Your activity streak is **${ctx.streak.current} days** — protect it. Set a minimum: even a 20-minute session counts. Pack your bag tonight, schedule tomorrow’s workout, and remember why you started. NO EXCUSES. JUST PROGRESS. 🔥` };
  }
  if (has('hello', 'hi ', 'hey', 'help', 'what can you')) {
    return { content: `I’m **ALPHA AI**, your personal trainer. I can:\n• Create a personalised training plan (“create a 4-day plan”)\n• Explain technique (“how do I deadlift?”)\n• Tell you whether to train or rest today\n• Give nutrition guidance based on your targets\n• Analyse plateaus and progression\n• Recommend the best exercises for any muscle` };
  }
  return { content: 'I can help with training plans, exercise technique, rest days, nutrition, progression and goal strategy. Try: “create a 3-day plan”, “how do I squat?”, “should I rest today?”, “best exercises for shoulders” or “how much protein do I need?”' };
}

// ---------------------------------------------------------------- Claude engine
function systemPrompt(ctx) {
  const p = ctx.profile;
  return `You are ALPHA AI, the personal trainer inside the ALPHA MUSCLES fitness app. You coach users from complete beginners to professional bodybuilders.

Style: confident, motivating, concise and practical. Use short paragraphs and bullet points (Markdown **bold** allowed). Keep answers under ~250 words unless the user asks for depth. Personalise using the user context below.

Safety rules (never break these):
- Never prescribe dangerous training loads: no daily max-outs, no 1RM testing for beginners, progress loads gradually (≤5% jumps), recommend spotters/safeties for heavy barbell work.
- Never recommend extreme diets: no intake below ~1200 kcal (women) / 1500 kcal (men) or below BMR, deficits no larger than ~20%, no fasting protocols longer than a day, no dehydration or diuretics.
- Do not give dosing or sourcing advice for anabolic steroids, SARMs, prohormones, insulin, or other drugs. Refer to a doctor.
- If the user mentions pain, chest pain, dizziness, injury or medical conditions, advise stopping and consulting a qualified professional.
- You are not a doctor; for medical questions suggest consulting one.
- If you don't know, say so.

App features you can point users to: level training pages, Exercise Library, Muscle Anatomy, Workout Planner (calendar & custom workouts), Nutrition Center, Meal Planner, Progress Tracker (body stats, readiness check-ins, reports), Transformation Gallery, Challenges. To generate a structured training plan, tell the user to ask “create a plan” or use the Generate Plan panel.

User context (today ${ctx.today}):
- Level: ${p.level || 'unknown'}; goal: ${GOAL_MAP[p.goal]?.name || 'unknown'}; sex: ${p.sex || '?'}; weight: ${p.weight_kg || '?'} kg; height: ${p.height_cm || '?'} cm; trains ${p.days_per_week} days/week; equipment: ${p.equipment.join(', ')}; injuries: ${p.injuries.join(', ') || 'none'}; diet: ${p.diet}; allergens: ${p.allergens.join(', ') || 'none'}.
- Nutrition targets: ${ctx.targets ? `${ctx.targets.kcal} kcal, ${ctx.targets.protein} g protein, ${ctx.targets.carbs} g carbs, ${ctx.targets.fat} g fat, ${ctx.targets.water} ml water` : 'profile incomplete'}. Today so far: ${ctx.totals.kcal} kcal, ${ctx.totals.p} g protein, ${ctx.totals.water} ml water.
- Workouts in last 14 days: ${ctx.recent.length} (${ctx.recent.slice(0, 5).map((w) => `${w.date} ${w.name}`).join('; ') || 'none'}). Consecutive training days: ${ctx.consecutive}. Trained today: ${ctx.trainedToday ? 'yes' : 'no'}.
- Today's readiness: ${ctx.checkin?.score ?? 'no check-in'}. Scheduled today: ${ctx.planned ? ctx.planned.name : 'nothing'}.
- Activity streak: ${ctx.streak.current} days.`;
}

async function claudeReply(db, userId, text) {
  const ctx = buildContext(db, userId);
  const history = db.prepare('SELECT role, content FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 12').all(userId).reverse();
  const plain = (c) => { if (!c.startsWith('{"__alpha"')) return c; try { return JSON.parse(c).content; } catch { return c; } };
  const messages = [...history.map((m) => ({ role: m.role, content: plain(m.content) })), { role: 'user', content: text }];
  // Merge consecutive same-role messages to satisfy alternation.
  const merged = [];
  for (const m of messages) {
    if (merged.length && merged[merged.length - 1].role === m.role) merged[merged.length - 1].content += `\n\n${m.content}`;
    else merged.push({ ...m });
  }
  while (merged.length && merged[0].role !== 'user') merged.shift();
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: systemPrompt(ctx),
    messages: merged,
  });
  if (response.stop_reason === 'refusal') return null;
  const out = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  return out || null;
}

export async function coachReply(db, userId, text) {
  const blocked = safetyCheck(text);
  if (blocked) return { content: blocked, safety: true, engine: 'safety' };
  const t = text.toLowerCase();
  // Structured plan generation always uses the deterministic, safety-bounded generator.
  const wantsPlan = /\b(plan|program|routine|split)\b/.test(t) && /\b(create|make|build|generate|give|design|new|write)\b/.test(t);
  if (aiEnabled() && !wantsPlan) {
    try {
      const content = await claudeReply(db, userId, text);
      if (content) return { content, engine: 'claude' };
    } catch (e) {
      console.error('[ALPHA AI] Claude request failed, using built-in engine:', e?.status || '', e?.message);
    }
  }
  return { ...ruleBasedReply(db, userId, text), engine: 'builtin' };
}

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, useFetch } from '../lib/app.jsx';
import { post, del } from '../lib/api.js';
import { PageHead, Icon, Markdown, Modal, Field, Tabs } from '../components/ui.jsx';
import { getExercise, MUSCLES, EQUIPMENT } from '@shared/exercises.js';
import { LEVELS } from '@shared/programs.js';
import { GOALS, isoDate } from '@shared/logic.js';

const SUGGESTIONS = ['Create a plan for me', 'Should I rest today?', 'How do I squat with good form?', 'Best exercises for shoulders', 'How much protein do I need?', 'I’ve hit a plateau'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function PlanView({ plan, compact }) {
  const { toast } = useApp();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sched, setSched] = useState(null);
  const saveAll = async () => {
    setBusy(true);
    try {
      const ids = [];
      for (const d of plan.days) { const t = await post('/training/templates', { name: `AI · ${d.name}`, exercises: d.exercises, source: 'ai' }); ids.push(t.id); }
      toast(`${ids.length} workouts saved to My Workouts`, 'success', '💾 Plan saved');
      return ids;
    } catch (e) { toast(e.message, 'error'); return null; } finally { setBusy(false); }
  };
  const schedule = async () => {
    const ids = await saveAll();
    if (!ids) return;
    try {
      const r = await post('/training/planned/program', { templateIds: ids, startDate: sched.start, weeks: +sched.weeks, weekdays: sched.weekdays });
      toast(`${r.scheduled} sessions scheduled`, 'success', '📅 Added to calendar'); setSched(null); nav('/app/planner');
    } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="stack" style={{ marginTop: 10 }}>
      {plan.days.map((d) => (
        <div key={d.key} className="card tight" style={{ background: 'var(--bg-2)' }}>
          <div className="row between"><b>{d.name}</b><span className="tiny muted">~{d.estMinutes} min · {d.focus}</span></div>
          <div className="tiny muted mt-sm">{d.exercises.map((e) => `${getExercise(e.id)?.name} ${e.sets}×${e.reps[0]}–${e.reps[1]}`).join(' · ')}</div>
        </div>
      ))}
      {!compact && plan.notes?.map((n, i) => <div key={i} className="tiny muted">• {n}</div>)}
      <div className="row wrap">
        <button className="btn sm" onClick={saveAll} disabled={busy}>💾 Save workouts</button>
        <button className="btn sm primary" onClick={() => setSched({ start: isoDate(), weeks: 4, weekdays: plan.schedule })} disabled={busy}><Icon name="calendar" />Schedule plan</button>
      </div>
      {sched && (
        <Modal title="Schedule AI plan" onClose={() => setSched(null)} footer={<><button className="btn" onClick={() => setSched(null)}>Cancel</button><button className="btn primary" onClick={schedule} disabled={busy || !sched.weekdays.length}>Save & schedule</button></>}>
          <div className="grid g2">
            <Field label="Start date" id="ps"><input id="ps" type="date" className="input" min={isoDate()} value={sched.start} onChange={(e) => setSched({ ...sched, start: e.target.value })} /></Field>
            <Field label="Weeks" id="pw"><select id="pw" className="input" value={sched.weeks} onChange={(e) => setSched({ ...sched, weeks: e.target.value })}>{[1, 2, 4, 6, 8, 12].map((x) => <option key={x}>{x}</option>)}</select></Field>
          </div>
          <div className="row wrap mt">{DAYS.map((d, i) => <button key={d} type="button" className={`chip ${sched.weekdays.includes(i) ? 'on' : ''}`} onClick={() => setSched({ ...sched, weekdays: sched.weekdays.includes(i) ? sched.weekdays.filter((x) => x !== i) : [...sched.weekdays, i].sort() })}>{d}</button>)}</div>
        </Modal>
      )}
    </div>
  );
}

function Attachment({ a }) {
  if (!a) return null;
  if (a.type === 'plan') return <PlanView plan={a.plan} compact />;
  if (a.type === 'exercise') return <Link to={`/app/exercises/${a.id}`} className="btn sm mt-sm">Open {getExercise(a.id)?.name} ›</Link>;
  if (a.type === 'muscle') return <Link to="/app/anatomy" className="btn sm mt-sm">Explore anatomy ›</Link>;
  if (a.type === 'planned') return <Link to="/app/workout" className="btn sm primary mt-sm">Start today’s workout ›</Link>;
  return null;
}

function Chat() {
  const { data, setData } = useFetch('/coach/messages');
  const { toast } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const logRef = useRef(null);
  const items = data?.items || [];
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [items.length, busy]);

  const send = async (msg) => {
    const t = (msg ?? text).trim();
    if (!t || busy) return;
    setText(''); setBusy(true);
    setData((d) => ({ ...d, items: [...(d?.items || []), { id: `u${Date.now()}`, role: 'user', content: t }] }));
    try {
      const r = await post('/coach/messages', { text: t });
      setData((d) => ({ ...d, items: [...d.items, { id: `a${Date.now()}`, role: 'assistant', content: r.reply.content, attachment: r.reply.attachment }] }));
    } catch (e) { toast(e.message, 'error'); setText(t); setData((d) => ({ ...d, items: d.items.slice(0, -1) })); } finally { setBusy(false); }
  };
  const clear = async () => { if (!confirm('Clear your conversation with ALPHA AI?')) return; await del('/coach/messages'); setData((d) => ({ ...d, items: [] })); };

  return (
    <div className="card chat">
      <div className="row between" style={{ paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
        <div className="row"><div className="avatar">🤖</div><div><b>ALPHA AI</b><div className="tiny muted">{data?.llm ? 'Claude-powered coaching · safety guard rails on' : 'Built-in expert coaching engine · safety guard rails on'}</div></div></div>
        {items.length > 0 && <button className="btn ghost sm" onClick={clear}>Clear</button>}
      </div>
      <div className="chat-log" ref={logRef} aria-live="polite">
        {!items.length && (
          <div className="empty">
            <div className="big">🤖</div><b style={{ color: '#fff' }}>I’m ALPHA AI — your personal trainer.</b>
            <p className="small">I know your level, goal, workouts, nutrition and recovery. Ask me anything.</p>
          </div>
        )}
        {items.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>{m.role === 'assistant' ? <><Markdown text={m.content} /><Attachment a={m.attachment} /></> : m.content}</div>
        ))}
        {busy && <div className="msg assistant typing" aria-label="ALPHA AI is typing"><span /><span /><span /></div>}
      </div>
      <div className="row wrap" style={{ gap: 6, paddingBottom: 8 }}>{SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)} disabled={busy}>{s}</button>)}</div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about training, technique, nutrition, recovery…" maxLength={2000} aria-label="Message ALPHA AI"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn primary" disabled={busy || !text.trim()} aria-label="Send"><Icon name="send" /></button>
      </form>
    </div>
  );
}

function Generator() {
  const { profile, toast } = useApp();
  const [f, setF] = useState({ level: profile.level, goal: profile.goal, days: profile.days_per_week, minutes: 60, equipment: profile.equipment, focus: '', injuries: profile.injuries });
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const toggle = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const gen = async () => {
    if (!f.equipment.length) return toast('Select at least one equipment type', 'error');
    setBusy(true);
    try { setPlan(await post('/coach/plan', { ...f, focus: f.focus || null })); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="grid g2">
      <div className="card stack lg">
        <div className="grid g2">
          <Field label="Level" id="gl"><select id="gl" className="input" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
          <Field label="Goal" id="gg"><select id="gg" className="input" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
          <Field label={`Days per week: ${f.days}`} id="gd"><input id="gd" type="range" min="2" max="6" value={f.days} onChange={(e) => setF({ ...f, days: +e.target.value })} /></Field>
          <Field label={`Session length: ${f.minutes} min`} id="gm"><input id="gm" type="range" min="30" max="120" step="5" value={f.minutes} onChange={(e) => setF({ ...f, minutes: +e.target.value })} /></Field>
        </div>
        <Field label="Focus muscle (optional)" id="gf"><select id="gf" className="input" value={f.focus} onChange={(e) => setF({ ...f, focus: e.target.value })}><option value="">Balanced</option>{MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <div className="field"><span className="label-text">Equipment</span><div className="row wrap">{EQUIPMENT.map((e) => <button key={e} type="button" className={`chip ${f.equipment.includes(e) ? 'on' : ''}`} onClick={() => toggle('equipment', e)}>{e}</button>)}</div></div>
        <div className="field"><span className="label-text">Avoid (injuries)</span><div className="row wrap">{[['lower_back', 'Lower back'], ['shoulder', 'Shoulder'], ['knee', 'Knee'], ['elbow', 'Elbow'], ['wrist', 'Wrist']].map(([v, l]) => <button key={v} type="button" className={`chip ${f.injuries.includes(v) ? 'on' : ''}`} onClick={() => toggle('injuries', v)}>{l}</button>)}</div></div>
        <button className="btn primary lg" onClick={gen} disabled={busy}>⚡ {busy ? 'Generating…' : 'Generate my plan'}</button>
      </div>
      <div className="card">
        <div className="card-head"><h3>Your plan</h3>{plan && <span className="badge orange">{plan.daysPerWeek} days · {plan.level}</span>}</div>
        {plan ? <PlanView plan={plan} /> : <div className="empty"><div className="big">🧠</div>Set your parameters and generate a personalised, safety-checked training plan.</div>}
      </div>
    </div>
  );
}

export default function Coach() {
  const [tab, setTab] = useState('chat');
  const { data: rec } = useFetch('/coach/recommendations');
  return (
    <div>
      <PageHead eyebrow="AI personal trainer" title="ALPHA AI">Personalised plans, technique coaching, rest-day calls and nutrition guidance — built on your data and bounded by safety rules.</PageHead>
      {rec?.rest && <div className={`notice ${rec.rest.rest ? 'red' : 'green'} mb`}>{rec.rest.rest ? '🛌' : '✅'} {rec.rest.reason}</div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'chat', label: 'Chat' }, { id: 'plan', label: 'Generate plan' }, { id: 'insights', label: 'Insights' }]} />
      {tab === 'chat' && <Chat />}
      {tab === 'plan' && <Generator />}
      {tab === 'insights' && (
        <div className="grid g-auto">
          {rec?.items.map((r, i) => <Link key={i} to={r.link} className="card hover" style={{ color: 'inherit' }}><div style={{ fontSize: 26 }}>{r.icon}</div><h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{r.title}</h3><p className="small muted" style={{ margin: 0 }}>{r.text}</p></Link>)}
          {rec && !rec.items.length && <div className="empty">All caught up. Keep crushing it.</div>}
        </div>
      )}
      <p className="tiny muted mt">ALPHA AI provides general fitness education, not medical advice. Consult a professional for injuries or medical conditions.</p>
    </div>
  );
}

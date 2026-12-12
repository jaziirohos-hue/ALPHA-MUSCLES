import { useState } from 'react';
import { useFetch, useApp } from '../lib/app.jsx';
import { post } from '../lib/api.js';
import { PageHead, Bar, Ring, Spinner, Seg, Tabs, ErrorBox } from '../components/ui.jsx';
import { RANKS } from '@shared/logic.js';
import { fmtNum, fmtDate } from '../lib/format.js';

const REASONS = { workout: '🏋️ Workout', lesson: '📚 Lesson', checkin: '🧠 Check-in', bodylog: '⚖️ Body log', food_day: '🥗 Food logged', water_goal: '💧 Water goal', challenge: '🎯 Challenge', photo: '📸 Photo' };

function ChallengeCard({ c, onClaim }) {
  return (
    <div className={`card ${c.complete && !c.claimed ? 'glow' : ''}`}>
      <div className="row between"><b>{c.name}</b><span className="badge orange">+{c.xp} XP</span></div>
      <p className="small muted" style={{ margin: '4px 0 10px' }}>{c.desc}</p>
      <Bar value={c.progress} label={c.name} />
      <div className="row between mt-sm">
        <span className="tiny muted">{fmtNum(Math.min(c.value, c.target))} / {fmtNum(c.target)}</span>
        {c.claimed ? <span className="badge green">✓ Claimed</span> : <button className="btn sm primary" disabled={!c.complete} onClick={() => onClaim(c)}>{c.complete ? 'Claim XP' : `${c.progress}%`}</button>}
      </div>
    </div>
  );
}

function Leaderboard() {
  const [scope, setScope] = useState('week');
  const { data, loading } = useFetch(`/leaderboard?scope=${scope}`, [scope]);
  return (
    <div className="card">
      <div className="card-head"><h3>🏆 Leaderboard</h3><Seg label="Scope" value={scope} onChange={setScope} options={[{ id: 'week', label: 'This week' }, { id: 'all', label: 'All time' }]} /></div>
      {loading && !data ? <Spinner /> : (
        <div className="list">
          {data.items.map((r) => (
            <div key={r.rank} className="list-item" style={r.me ? { background: 'rgba(255,106,0,.08)', borderRadius: 10, padding: '12px 10px' } : undefined}>
              <b style={{ width: 30, fontSize: 16, textAlign: 'center' }}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</b>
              <div className="avatar" style={{ width: 32, height: 32, fontSize: 13 }}>{r.name[0]}</div>
              <div style={{ flex: 1 }}><b className="small">{r.name}</b><div className="tiny muted" style={{ textTransform: 'capitalize' }}>{r.level || '—'}</div></div>
              <b>{fmtNum(r.score)} XP</b>
            </div>
          ))}
          {!data.items.length && <div className="empty small">No activity yet this week.</div>}
          {data.me && data.me.rank > 50 && <div className="tiny muted mt-sm">Your rank: #{data.me.rank}</div>}
        </div>
      )}
      <div className="tiny muted mt-sm">You can hide yourself from leaderboards in Settings.</div>
    </div>
  );
}

export default function Challenges() {
  const { data, loading, error, reload } = useFetch('/game');
  const { reward, toast } = useApp();
  const [tab, setTab] = useState('challenges');
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const claim = async (c) => { try { reward(await post('/challenges/claim', { id: c.id, period: c.period })); reload(); } catch (e) { toast(e.message, 'error'); } };
  const { level, stats, streaks, badges, challenges } = data;
  const earned = badges.filter((b) => b.earned).length;
  const nextRank = RANKS[Math.min(RANKS.length - 1, Math.floor((level.level - 1) / 3) + 1)];

  return (
    <div className="stack lg">
      <PageHead eyebrow="Gamification" title="Challenges & XP">Earn XP for every workout, meal, check-in and lesson. Level up, unlock badges and climb the leaderboard.</PageHead>
      <div className="grid g3">
        <div className="card hero-card row" style={{ gap: 20 }}>
          <Ring value={level.pct} size={130}><b style={{ fontSize: 34 }}>{level.level}</b><span className="tiny muted">LEVEL</span></Ring>
          <div className="stack" style={{ gap: 4 }}>
            <div className="eyebrow">Rank</div><h2 className="display" style={{ fontSize: 30 }}>{level.rank}</h2>
            <div className="small"><b>{fmtNum(level.xp)}</b> XP · {fmtNum(level.next - level.xp)} to next level</div>
            {nextRank !== level.rank && <div className="tiny muted">Next rank: {nextRank}</div>}
          </div>
        </div>
        <div className="card grid g2">
          <div className="stat"><div className="label">🔥 Day streak</div><div className="value">{streaks.current}</div><div className="tiny muted">Best {streaks.best}</div></div>
          <div className="stat"><div className="label">📅 Week streak</div><div className="value">{streaks.weekStreak}</div><div className="tiny muted">Best {streaks.bestWeek}</div></div>
          <div className="stat"><div className="label">🏅 Badges</div><div className="value">{earned}<small>/ {badges.length}</small></div></div>
          <div className="stat"><div className="label">🎯 Challenges</div><div className="value">{stats.challenges}</div></div>
        </div>
        <div className="card">
          <div className="card-head"><h3>Milestones</h3></div>
          <div className="stack">
            {[['Workouts', stats.workouts, [1, 10, 50, 100, 250]], ['Volume (t)', Math.round(stats.volume / 1000), [1, 10, 100, 500]], ['PRs', stats.prs, [1, 10, 25, 50]]].map(([l, v, steps]) => {
              const next = steps.find((s) => s > v) || steps[steps.length - 1];
              return <div key={l}><div className="row between small"><b>{l}</b><span className="muted">{fmtNum(v)} / {next}</span></div><Bar value={v} max={next} label={l} /></div>;
            })}
          </div>
        </div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'challenges', label: 'Challenges' }, { id: 'badges', label: `Badges (${earned})` }, { id: 'leaderboard', label: 'Leaderboard' }, { id: 'xp', label: 'XP history' }]} />
      {tab === 'challenges' && (
        <div className="stack lg">
          <div><h3 className="mb">Daily challenges <span className="muted small">· reset at midnight</span></h3><div className="grid g3">{challenges.daily.map((c) => <ChallengeCard key={c.id} c={c} onClaim={claim} />)}</div></div>
          <div><h3 className="mb">Weekly challenges <span className="muted small">· week of {fmtDate(challenges.weekStart)}</span></h3><div className="grid g3">{challenges.weekly.map((c) => <ChallengeCard key={c.id} c={c} onClaim={claim} />)}</div></div>
        </div>
      )}
      {tab === 'badges' && (
        <div className="grid g-auto-sm">
          {badges.map((b) => (
            <div key={b.id} className={`badge-tile ${b.earned ? 'earned' : 'locked'}`}>
              <div className="ico">{b.icon}</div><h4>{b.name}</h4><p>{b.desc}</p>
              {b.earned && <div className="tiny" style={{ color: 'var(--orange-3)', marginTop: 6 }}>Earned {fmtDate(b.earned_at.slice(0, 10))}</div>}
            </div>
          ))}
        </div>
      )}
      {tab === 'leaderboard' && <Leaderboard />}
      {tab === 'xp' && (
        <div className="card">
          <div className="list">{data.xpLog.map((x, i) => <div key={i} className="list-item small"><span style={{ flex: 1 }}>{REASONS[x.reason] || x.reason}</span><span className="muted">{new Date(x.created_at + 'Z').toLocaleString()}</span><b className="up">+{x.amount}</b></div>)}</div>
          {!data.xpLog.length && <div className="empty small">No XP yet — complete a workout to start earning.</div>}
        </div>
      )}
    </div>
  );
}

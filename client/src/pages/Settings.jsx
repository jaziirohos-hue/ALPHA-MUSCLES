import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { put, post, del } from '../lib/api.js';
import { PageHead, Switch, Field, Modal, Seg, Icon } from '../components/ui.jsx';
import { notificationsSupported, requestNotificationPermission, beep } from '../lib/notify.js';

function Row({ title, desc, children }) {
  return <div className="list-item"><div style={{ flex: 1 }}><b className="small">{title}</b>{desc && <div className="tiny muted">{desc}</div>}</div>{children}</div>;
}

export default function Settings() {
  const { profile, toast, refresh, logout } = useApp();
  const nav = useNavigate();
  const [s, setS] = useState(profile.settings);
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : 'unsupported');
  const [pw, setPw] = useState(null);
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (patch) => {
    const next = { ...s, ...patch, notifications: { ...s.notifications, ...(patch.notifications || {}) } };
    setS(next);
    try { await put('/profile/settings', patch); refresh(); } catch (e) { toast(e.message, 'error'); setS(s); }
  };
  const n = (k, v) => save({ notifications: { [k]: v } });
  const enablePush = async () => { const p = await requestNotificationPermission(); setPerm(p); if (p === 'granted') toast('Browser notifications enabled', 'success'); else if (p === 'denied') toast('Notifications are blocked in your browser settings', 'error'); };

  const changePw = async () => {
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) return toast('New password needs 8+ characters with a letter and a number', 'error');
    if (pw.next !== pw.confirm) return toast('Passwords do not match', 'error');
    setBusy(true);
    try { await post('/auth/password', { current: pw.current, next: pw.next }); toast('Password changed. Other sessions were signed out.', 'success'); setPw(null); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const deleteAccount = async () => {
    setBusy(true);
    try { await del('/auth/account', { password: delPw }); await logout(); nav('/'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="stack lg" style={{ maxWidth: 860 }}>
      <PageHead eyebrow="You" title="Settings & Notifications" />
      <div className="card">
        <div className="card-head"><h3>🔔 Notifications</h3></div>
        <div className="list">
          <Row title="Browser notifications" desc={perm === 'granted' ? 'Enabled on this device' : perm === 'denied' ? 'Blocked — allow notifications for this site in your browser settings' : perm === 'unsupported' ? 'Not supported in this browser' : 'Allow ALPHA to alert you when rest is over and when it’s time to train'}>
            {perm === 'default' && <button className="btn sm primary" onClick={enablePush}>Enable</button>}
            {perm === 'granted' && <span className="badge green">On</span>}
          </Row>
          <Row title="Daily workout reminder" desc="Reminds you at your chosen time while ALPHA is open"><Switch label="Daily workout reminder" checked={s.notifications.workoutReminder} onChange={(v) => n('workoutReminder', v)} /></Row>
          <Row title="Reminder time"><input type="time" className="input sm" style={{ width: 'auto' }} value={s.notifications.reminderTime} onChange={(e) => e.target.value && n('reminderTime', e.target.value)} aria-label="Reminder time" /></Row>
          <Row title="Rest timer sound" desc="Beep + vibration when rest ends"><button className="btn sm ghost" onClick={() => beep()}>Test</button><Switch label="Rest timer sound" checked={s.notifications.restTimerSound} onChange={(v) => n('restTimerSound', v)} /></Row>
          <Row title="Rest timer notification" desc="System notification when the app is in the background"><Switch label="Rest timer notification" checked={s.notifications.restTimerNotify} onChange={(v) => n('restTimerNotify', v)} /></Row>
          <Row title="Achievement alerts" desc="Celebrate XP and badges in-app"><Switch label="Achievement alerts" checked={s.notifications.achievements} onChange={(v) => n('achievements', v)} /></Row>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h3>🏋️ Training preferences</h3></div>
        <div className="list">
          <Row title="Weight unit" desc="Used for logging and displaying lifts"><Seg label="Weight unit" value={s.weightUnit} onChange={(v) => save({ weightUnit: v })} options={[{ id: 'kg', label: 'kg' }, { id: 'lb', label: 'lb' }]} /></Row>
          <Row title="Default rest timer" desc="Used for the manual rest timer"><select className="input sm" style={{ width: 'auto' }} value={s.defaultRest} onChange={(e) => save({ defaultRest: +e.target.value })} aria-label="Default rest">{[30, 45, 60, 75, 90, 120, 150, 180, 240].map((x) => <option key={x} value={x}>{x}s</option>)}</select></Row>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h3>🔒 Privacy & security</h3></div>
        <div className="list">
          <Row title="Show me on leaderboards" desc="Only your first name and last initial are shown"><Switch label="Show on leaderboards" checked={s.leaderboard} onChange={(v) => save({ leaderboard: v })} /></Row>
          <Row title="Password"><button className="btn sm" onClick={() => setPw({ current: '', next: '', confirm: '' })}>Change password</button></Row>
          <Row title="Export my data" desc="Download all your workouts, nutrition and progress as JSON"><a className="btn sm" href="/api/profile/export" download><Icon name="download" />Export</a></Row>
          <Row title="Delete account" desc="Permanently delete your account, data and photos"><button className="btn sm danger" onClick={() => setDelOpen(true)}>Delete</button></Row>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h3>ℹ️ About</h3></div>
        <p className="small muted">ALPHA MUSCLES gives general fitness guidance, not medical advice. Check with a doctor before starting a new program if you have any health condition.</p>
        <p className="credit">3D anatomy model: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html" target="_blank" rel="noopener noreferrer">BodyParts3D</a>, © The Database Center for Life Science, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. The model was simplified, split into muscle groups and recolored for this app.</p>
      </div>
      {pw && (
        <Modal title="Change password" onClose={() => setPw(null)} footer={<><button className="btn" onClick={() => setPw(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={changePw}>Update password</button></>}>
          <div className="stack lg">
            <Field label="Current password" id="cp"><input id="cp" type="password" className="input" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
            <Field label="New password" id="np" hint="8+ characters with a letter and a number"><input id="np" type="password" className="input" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
            <Field label="Confirm new password" id="cnp"><input id="cnp" type="password" className="input" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {delOpen && (
        <Modal title="Delete account" onClose={() => setDelOpen(false)} footer={<><button className="btn" onClick={() => setDelOpen(false)}>Cancel</button><button className="btn danger" disabled={busy || !delPw} onClick={deleteAccount}>Permanently delete</button></>}>
          <div className="notice red mb">This cannot be undone. All workouts, nutrition logs, progress photos and achievements will be deleted.</div>
          <Field label="Enter your password to confirm" id="dp"><input id="dp" type="password" className="input" value={delPw} onChange={(e) => setDelPw(e.target.value)} /></Field>
        </Modal>
      )}
    </div>
  );
}

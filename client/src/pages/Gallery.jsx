import { useRef, useState } from 'react';
import { useFetch, useApp } from '../lib/app.jsx';
import { post, del } from '../lib/api.js';
import { PageHead, Icon, Modal, Field, Seg, Empty, Spinner } from '../components/ui.jsx';
import { isoDate } from '@shared/logic.js';
import { fmtDate } from '../lib/format.js';

// Downscale to max 1600px and re-encode as JPEG (strips EXIF/location metadata).
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Please choose a JPEG, PNG or WebP image.'));
    if (file.size > 25 * 1024 * 1024) return reject(new Error('Image is too large (max 25 MB before compression).'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}

export default function Gallery() {
  const { data, loading, reload } = useFetch('/progress/photos');
  const { toast, reward } = useApp();
  const [upload, setUpload] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pose, setPose] = useState('all');
  const [compare, setCompare] = useState([]);
  const [view, setView] = useState(null);
  const fileRef = useRef(null);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { setUpload({ data: await resizeImage(file), pose: 'front', date: isoDate(), note: '' }); } catch (err) { toast(err.message, 'error'); }
  };
  const save = async () => {
    setBusy(true);
    try { reward(await post('/progress/photos', upload)); toast('Photo saved privately to your gallery', 'success'); setUpload(null); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (p) => { if (!confirm('Delete this photo permanently?')) return; try { await del(`/progress/photos/${p.id}`); setView(null); setCompare((c) => c.filter((x) => x !== p.id)); reload(); } catch (e) { toast(e.message, 'error'); } };
  const toggleCompare = (id) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c.slice(-1), id]));
  const list = (data || []).filter((p) => pose === 'all' || p.pose === pose);
  const cmp = compare.map((id) => data?.find((p) => p.id === id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="stack lg">
      <PageHead eyebrow="Results" title="Transformation Gallery" actions={<><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={pick} /><button className="btn primary" onClick={() => fileRef.current?.click()}><Icon name="camera" />Add photo</button></>}>
        Private progress photos — visible only to you. Select two to compare side by side.
      </PageHead>
      <Seg label="Pose" value={pose} onChange={setPose} options={[{ id: 'all', label: 'All' }, { id: 'front', label: 'Front' }, { id: 'side', label: 'Side' }, { id: 'back', label: 'Back' }, { id: 'other', label: 'Other' }]} />
      {cmp.length === 2 && (
        <div className="card glow">
          <div className="card-head"><h3>Before / After</h3><button className="btn sm ghost" onClick={() => setCompare([])}>Clear</button></div>
          <div className="compare">
            {cmp.map((p, i) => (
              <div key={p.id}>
                <div className="photo"><img src={`/api/progress/photos/${p.id}/file`} alt={`${i ? 'After' : 'Before'}: ${p.pose} on ${p.date}`} /></div>
                <div className="small mt-sm"><b>{i ? 'After' : 'Before'}</b> · {fmtDate(p.date, { month: 'short', day: 'numeric', year: 'numeric' })}{p.weight ? ` · ${p.weight} kg` : ''}</div>
              </div>
            ))}
          </div>
          {cmp[0].weight && cmp[1].weight && <div className="notice mt">Weight change: <b>{(cmp[1].weight - cmp[0].weight > 0 ? '+' : '') + (cmp[1].weight - cmp[0].weight).toFixed(1)} kg</b> over {Math.round((new Date(cmp[1].date) - new Date(cmp[0].date)) / 864e5)} days</div>}
        </div>
      )}
      {loading && !data ? <Spinner /> : list.length ? (
        <div className="photo-grid">
          {list.map((p) => (
            <div key={p.id} className="photo" style={compare.includes(p.id) ? { outline: '3px solid var(--orange)' } : undefined}>
              <button style={{ all: 'unset', cursor: 'zoom-in', display: 'block', width: '100%', height: '100%' }} onClick={() => setView(p)} aria-label={`View ${p.pose} photo from ${p.date}`}>
                <img src={`/api/progress/photos/${p.id}/file`} alt={`${p.pose} pose, ${p.date}`} loading="lazy" />
              </button>
              <div className="meta row between"><span><b style={{ textTransform: 'capitalize' }}>{p.pose}</b> · {fmtDate(p.date)}</span>
                <label className="row tiny" style={{ gap: 4 }}><input type="checkbox" checked={compare.includes(p.id)} onChange={() => toggleCompare(p.id)} aria-label="Select to compare" />Compare</label></div>
            </div>
          ))}
        </div>
      ) : <Empty icon="📸" title="No photos yet">Take “Day 1” photos in consistent lighting — front, side and back. Future you will thank you.</Empty>}

      {upload && (
        <Modal title="New progress photo" onClose={() => setUpload(null)} footer={<><button className="btn" onClick={() => setUpload(null)}>Cancel</button><button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Uploading…' : 'Save photo'}</button></>}>
          <div className="grid g2">
            <div className="photo"><img src={upload.data} alt="Preview" /></div>
            <div className="stack lg">
              <Field label="Pose" id="pp"><select id="pp" className="input" value={upload.pose} onChange={(e) => setUpload({ ...upload, pose: e.target.value })}>{['front', 'side', 'back', 'other'].map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Date" id="pd"><input id="pd" type="date" className="input" max={isoDate()} value={upload.date} onChange={(e) => setUpload({ ...upload, date: e.target.value })} /></Field>
              <Field label="Note (optional)" id="pn"><input id="pn" className="input" maxLength={200} value={upload.note} onChange={(e) => setUpload({ ...upload, note: e.target.value })} /></Field>
              <div className="tiny muted">Photos are compressed in your browser, location metadata is removed, and they are stored privately on your account.</div>
            </div>
          </div>
        </Modal>
      )}
      {view && (
        <Modal title={`${view.pose} · ${fmtDate(view.date, { month: 'long', day: 'numeric', year: 'numeric' })}`} onClose={() => setView(null)} wide footer={<button className="btn danger" onClick={() => remove(view)}><Icon name="trash" />Delete</button>}>
          <img src={`/api/progress/photos/${view.id}/file`} alt={`${view.pose} on ${view.date}`} style={{ maxHeight: '70vh', margin: '0 auto', borderRadius: 12 }} />
          {(view.note || view.weight) && <p className="small muted">{view.weight ? `${view.weight} kg` : ''}{view.note && view.weight ? ' · ' : ''}{view.note}</p>}
        </Modal>
      )}
    </div>
  );
}

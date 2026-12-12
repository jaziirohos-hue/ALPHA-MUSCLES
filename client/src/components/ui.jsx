import { useEffect, useId, useRef } from 'react';

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  dumbbell: 'M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12',
  book: 'M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4zM4 16a4 4 0 0 1 4-4h10',
  body: 'M12 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6 9h12l-2 6h-2l-1 7h-2l-1-7H8z',
  calendar: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  bot: 'M5 9h14v10H5zM12 5v4M9 13h.01M15 13h.01M9 16h6M3 13v2M21 13v2',
  apple: 'M12 7c-1-2-3-3-5-2-3 1.5-3 6-1 10 1.5 3 3.5 5 6 3 2.5 2 4.5 0 6-3 2-4 2-8.5-1-10-2-1-4 0-5 2zM12 7c0-2 1-4 3-4',
  utensils: 'M6 3v8a2 2 0 0 0 4 0V3M8 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.01',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12l5 5L20 7',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h4v16H7zM13 4h4v16h-4z',
  timer: 'M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 10v4l2 2M9 2h6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  fire: 'M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-3 3-5 5-5 8 0 4 3 7 7 7z',
  droplet: 'M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  send: 'M4 12l16-8-6 16-3-7z',
  chevronL: 'M15 6l-6 6 6 6', chevronR: 'M9 6l6 6-6 6', chevronD: 'M6 9l6 6 6-6',
  edit: 'M4 20h4L20 8l-4-4L4 16zM14 6l4 4',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
};
export function Icon({ name, size, className, title }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={PATHS[name] || PATHS.star} />
    </svg>
  );
}

export function Logo({ size = 34, word = true }) {
  return (
    <span className="logo">
      <svg className="logo-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb36b" /><stop offset=".5" stopColor="#ff6a00" /><stop offset="1" stopColor="#d93a00" /></linearGradient></defs>
        <path d="M32 4 L60 58 H45 L32 31 L19 58 H4 Z" fill="url(#lg-a)" />
        <path d="M16 42 H48 V49 H16 Z" fill="#fff" />
        <path d="M10 39 h4 v13 h-4z M50 39 h4 v13 h-4z" fill="#fff" />
      </svg>
      {word && <span className="logo-word">Alpha <span>Muscles</span></span>}
    </span>
  );
}

export function Modal({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, textarea, button:not(.modal-close)')?.focus();
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><h3>{title}</h3><button className="btn ghost icon modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Ring({ value = 0, max = 100, size = 120, stroke = 11, color = 'url(#ring-grad)', children, track = '#22242a' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, max ? value / max : 0));
  const gid = useId().replace(/:/g, '');
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(p * 100)}%`}>
        <defs><linearGradient id={`rg${gid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb36b" /><stop offset="1" stopColor="#ff5a00" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color === 'url(#ring-grad)' ? `url(#rg${gid})` : color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  );
}

export const Bar = ({ value, max = 100, color = '', thick, label }) => (
  <div className={`bar ${color} ${thick ? 'thick' : ''}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
    <i style={{ width: `${Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))}%` }} />
  </div>
);

export const Spinner = () => <div className="center"><div className="spinner" role="status" aria-label="Loading" /></div>;
export const Empty = ({ icon = '🏋️', title, children }) => <div className="empty"><div className="big">{icon}</div><div style={{ fontWeight: 700, color: '#fff' }}>{title}</div>{children && <div className="small mt-sm">{children}</div>}</div>;
export const ErrorBox = ({ error, onRetry }) => error ? <div className="form-error row between"><span>{error.message || String(error)}</span>{onRetry && <button className="btn sm" onClick={onRetry}>Retry</button>}</div> : null;

export function Field({ label, error, hint, children, id }) {
  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      {children}
      {error ? <span className="error" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export const Switch = ({ checked, onChange, label }) => (
  <label className="switch"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} /><span /></label>
);

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (<button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>))}
    </div>
  );
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (<button type="button" key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>{o.label}</button>))}
    </div>
  );
}

// Minimal, safe markdown: **bold**, bullet & numbered lists, paragraphs. No HTML injection.
export function Markdown({ text }) {
  const blocks = String(text || '').split(/\n{2,}/);
  const inline = (s, k) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**') && part.endsWith('**') ? <strong key={`${k}-${i}`}>{part.slice(2, -2)}</strong> : <span key={`${k}-${i}`}>{part}</span>);
  return (
    <div className="md">
      {blocks.map((b, bi) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*([•\-*]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0]);
          const items = lines.map((l, i) => <li key={i}>{inline(l.replace(/^\s*([•\-*]|\d+\.)\s+/, ''), `${bi}-${i}`)}</li>);
          return ordered ? <ol key={bi}>{items}</ol> : <ul key={bi}>{items}</ul>;
        }
        // Mixed: heading line + list
        const firstList = lines.findIndex((l) => /^\s*([•\-*]|\d+\.)\s+/.test(l));
        if (firstList > 0 && lines.slice(firstList).every((l) => /^\s*([•\-*]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[firstList]);
          const items = lines.slice(firstList).map((l, i) => <li key={i}>{inline(l.replace(/^\s*([•\-*]|\d+\.)\s+/, ''), `${bi}-l${i}`)}</li>);
          return <div key={bi}><p>{lines.slice(0, firstList).map((l, i) => <span key={i}>{inline(l, `${bi}-h${i}`)}{i < firstList - 1 && <br />}</span>)}</p>{ordered ? <ol>{items}</ol> : <ul>{items}</ul>}</div>;
        }
        return <p key={bi}>{lines.map((l, i) => <span key={i}>{inline(l, `${bi}-${i}`)}{i < lines.length - 1 && <br />}</span>)}</p>;
      })}
    </div>
  );
}

export function PageHead({ eyebrow, title, children, actions }) {
  return (
    <div className="page-head">
      <div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="display">{title}</h1>{children && <p>{children}</p>}</div>
      {actions && <div className="row wrap">{actions}</div>}
    </div>
  );
}

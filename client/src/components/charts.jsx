// Lightweight responsive SVG charts.
import { useId, useState } from 'react';
import { fmtDate, fmtNum } from '../lib/format.js';

const niceRange = (min, max) => {
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12;
  return [min - pad, max + pad];
};

export function LineChart({ data, height = 200, color = '#ff6a00', unit = '', area = true, yZero = false, target, label = 'Chart' }) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  if (!data?.length) return <div className="empty small">No data yet</div>;
  const W = 600, H = height, L = 40, R = 12, T = 12, B = 26;
  const ys = data.map((d) => d.y).concat(target != null ? [target] : []);
  let [y0, y1] = niceRange(Math.min(...ys), Math.max(...ys));
  if (yZero) y0 = 0;
  const xs = (i) => L + (data.length === 1 ? (W - L - R) / 2 : (i / (data.length - 1)) * (W - L - R));
  const yv = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const pts = data.map((d, i) => [xs(i), yv(d.y)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1].map((t) => y0 + (y1 - y0) * t);
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${data.length} points, latest ${fmtNum(data[data.length - 1].y, 1)}${unit}`}
      onMouseLeave={() => setHover(null)}>
      <defs><linearGradient id={`a${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <g className="grid">{ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={yv(t)} y2={yv(t)} /><text x={L - 6} y={yv(t) + 3} textAnchor="end">{fmtNum(t, Math.abs(y1 - y0) < 10 ? 1 : 0)}</text></g>)}</g>
      {target != null && <g><line x1={L} x2={W - R} y1={yv(target)} y2={yv(target)} stroke="#22c55e" strokeDasharray="6 4" /><text x={W - R} y={yv(target) - 4} textAnchor="end" style={{ fill: '#86efac' }}>target</text></g>}
      {area && <path d={`${line} L${pts[pts.length - 1][0]},${H - B} L${pts[0][0]},${H - B} Z`} fill={`url(#a${gid})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r={hover === i ? 5.5 : data.length < 25 ? 3 : 0} fill={hover === i ? '#fff' : color} />
          <rect x={p[0] - (W - L - R) / data.length / 2} y={T} width={Math.max(4, (W - L - R) / data.length)} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
          {i % labelEvery === 0 && <text x={p[0]} y={H - 8} textAnchor="middle">{data[i].label || (data[i].x?.length === 10 ? fmtDate(data[i].x) : data[i].x)}</text>}
        </g>
      ))}
      {hover != null && (
        <g pointerEvents="none">
          <rect x={Math.min(W - 130, Math.max(L, pts[hover][0] - 60))} y={Math.max(0, pts[hover][1] - 40)} width="120" height="28" rx="7" fill="#1b1d22" stroke="#33363f" />
          <text x={Math.min(W - 130, Math.max(L, pts[hover][0] - 60)) + 60} y={Math.max(0, pts[hover][1] - 40) + 18} textAnchor="middle" style={{ fill: '#fff', fontWeight: 700 }}>
            {fmtNum(data[hover].y, 1)}{unit} · {data[hover].x?.length === 10 ? fmtDate(data[hover].x) : data[hover].label || data[hover].x}
          </text>
        </g>
      )}
    </svg>
  );
}

export function BarChart({ data, height = 200, color = '#ff6a00', unit = '', target, label = 'Chart', colorFn }) {
  const gid = useId().replace(/:/g, '');
  if (!data?.length) return <div className="empty small">No data yet</div>;
  const W = 600, H = height, L = 40, R = 10, T = 12, B = 26;
  const max = Math.max(1, ...data.map((d) => d.y), target || 0) * 1.12;
  const bw = (W - L - R) / data.length;
  const yv = (v) => T + (1 - v / max) * (H - T - B);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${data.map((d) => `${d.label || d.x} ${fmtNum(d.y)}${unit}`).join(', ')}`}>
      <defs><linearGradient id={`b${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb36b" /><stop offset="1" stopColor={color} /></linearGradient></defs>
      <g className="grid">{[0, 0.5, 1].map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={yv(max * t / 1.12)} y2={yv(max * t / 1.12)} /><text x={L - 6} y={yv(max * t / 1.12) + 3} textAnchor="end">{fmtNum(max * t / 1.12)}</text></g>)}</g>
      {target != null && <line x1={L} x2={W - R} y1={yv(target)} y2={yv(target)} stroke="#22c55e" strokeDasharray="6 4" />}
      {data.map((d, i) => {
        const h = Math.max(d.y > 0 ? 2 : 0, H - B - yv(d.y));
        return (
          <g key={i}>
            <rect x={L + i * bw + bw * 0.18} y={H - B - h} width={bw * 0.64} height={h} rx={Math.min(6, bw * 0.2)} fill={colorFn ? colorFn(d) : `url(#b${gid})`}><title>{`${d.label || d.x}: ${fmtNum(d.y)}${unit}`}</title></rect>
            {(data.length <= 14 || i % Math.ceil(data.length / 10) === 0) && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle">{d.label || (d.x?.length === 10 ? fmtDate(d.x) : d.x)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// Horizontal bars, e.g. weekly sets per muscle.
export function HBars({ data, max, unit = '', zones }) {
  const m = max || Math.max(1, ...data.map((d) => d.y));
  return (
    <div className="stack" style={{ gap: 9 }}>
      {data.map((d) => {
        const zone = zones ? zones(d.y) : null;
        return (
          <div key={d.x}>
            <div className="row between small"><span style={{ fontWeight: 600 }}>{d.label || d.x}</span><span className="muted">{fmtNum(d.y, 1)}{unit}{zone && <span className={`badge ${zone.color}`} style={{ marginLeft: 8 }}>{zone.label}</span>}</span></div>
            <div className={`bar ${zone?.bar || ''}`} style={{ marginTop: 4 }}><i style={{ width: `${Math.min(100, (d.y / m) * 100)}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

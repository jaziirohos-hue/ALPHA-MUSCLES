// Interactive anatomical body map (stylised) + exercise illustration built from it.
import { MUSCLES } from '@shared/exercises.js';

const SKIN_FRONT = 'M100 50 C112 50 116 56 116 62 L140 70 C152 74 158 86 158 100 L164 150 L170 200 L162 204 L150 160 L144 130 L134 190 L136 220 L132 300 L130 372 L112 376 L106 300 L102 232 L98 232 L94 300 L88 376 L70 372 L68 300 L64 220 L66 190 L56 130 L50 160 L38 204 L30 200 L36 150 L42 100 C42 86 48 74 60 70 L84 62 C84 56 88 50 100 50 Z';
const SKIN_BACK = SKIN_FRONT;

// Each region: muscle id, svg element props.
const FRONT = [
  { m: 'shoulders', el: 'ellipse', p: { cx: 64, cy: 84, rx: 15, ry: 13 } },
  { m: 'shoulders', el: 'ellipse', p: { cx: 136, cy: 84, rx: 15, ry: 13 } },
  { m: 'chest', el: 'path', p: { d: 'M78 76 L99 74 L99 110 C90 114 80 112 74 104 C70 94 72 82 78 76 Z' } },
  { m: 'chest', el: 'path', p: { d: 'M122 76 L101 74 L101 110 C110 114 120 112 126 104 C130 94 128 82 122 76 Z' } },
  { m: 'biceps', el: 'ellipse', p: { cx: 54, cy: 122, rx: 9, ry: 21, transform: 'rotate(8 54 122)' } },
  { m: 'biceps', el: 'ellipse', p: { cx: 146, cy: 122, rx: 9, ry: 21, transform: 'rotate(-8 146 122)' } },
  { m: 'forearms', el: 'ellipse', p: { cx: 45, cy: 170, rx: 8, ry: 25, transform: 'rotate(12 45 170)' } },
  { m: 'forearms', el: 'ellipse', p: { cx: 155, cy: 170, rx: 8, ry: 25, transform: 'rotate(-12 155 170)' } },
  { m: 'abs', el: 'path', p: { d: 'M86 116 H114 L113 178 C108 186 92 186 87 178 Z' } },
  { m: 'abs', el: 'path', p: { d: 'M76 116 L84 118 L85 176 L72 168 L70 140 Z' } },
  { m: 'abs', el: 'path', p: { d: 'M124 116 L116 118 L115 176 L128 168 L130 140 Z' } },
  { m: 'quads', el: 'path', p: { d: 'M70 210 C76 200 92 200 98 212 L96 282 C92 294 80 294 74 284 C68 260 67 230 70 210 Z' } },
  { m: 'quads', el: 'path', p: { d: 'M130 210 C124 200 108 200 102 212 L104 282 C108 294 120 294 126 284 C132 260 133 230 130 210 Z' } },
  { m: 'calves', el: 'ellipse', p: { cx: 80, cy: 330, rx: 9, ry: 30 } },
  { m: 'calves', el: 'ellipse', p: { cx: 120, cy: 330, rx: 9, ry: 30 } },
];
const BACK = [
  { m: 'back', el: 'path', p: { d: 'M84 64 L100 58 L116 64 L132 76 L120 92 L100 96 L80 92 L68 76 Z' } },
  { m: 'back', el: 'path', p: { d: 'M74 94 L99 98 L99 176 C92 176 84 170 80 160 C74 140 70 112 74 94 Z' } },
  { m: 'back', el: 'path', p: { d: 'M126 94 L101 98 L101 176 C108 176 116 170 120 160 C126 140 130 112 126 94 Z' } },
  { m: 'shoulders', el: 'ellipse', p: { cx: 62, cy: 84, rx: 14, ry: 12 } },
  { m: 'shoulders', el: 'ellipse', p: { cx: 138, cy: 84, rx: 14, ry: 12 } },
  { m: 'triceps', el: 'ellipse', p: { cx: 54, cy: 122, rx: 9, ry: 22, transform: 'rotate(8 54 122)' } },
  { m: 'triceps', el: 'ellipse', p: { cx: 146, cy: 122, rx: 9, ry: 22, transform: 'rotate(-8 146 122)' } },
  { m: 'forearms', el: 'ellipse', p: { cx: 45, cy: 170, rx: 8, ry: 25, transform: 'rotate(12 45 170)' } },
  { m: 'forearms', el: 'ellipse', p: { cx: 155, cy: 170, rx: 8, ry: 25, transform: 'rotate(-12 155 170)' } },
  { m: 'glutes', el: 'path', p: { d: 'M70 196 C74 184 92 182 99 192 L99 222 C90 230 76 228 70 218 Z' } },
  { m: 'glutes', el: 'path', p: { d: 'M130 196 C126 184 108 182 101 192 L101 222 C110 230 124 228 130 218 Z' } },
  { m: 'hamstrings', el: 'path', p: { d: 'M71 228 C80 234 92 234 97 228 L95 290 C90 300 78 300 74 290 C70 270 69 248 71 228 Z' } },
  { m: 'hamstrings', el: 'path', p: { d: 'M129 228 C120 234 108 234 103 228 L105 290 C110 300 122 300 126 290 C130 270 131 248 129 228 Z' } },
  { m: 'calves', el: 'ellipse', p: { cx: 81, cy: 328, rx: 11, ry: 28 } },
  { m: 'calves', el: 'ellipse', p: { cx: 119, cy: 328, rx: 11, ry: 28 } },
];

const NAME = Object.fromEntries(MUSCLES.map((m) => [m.id, m.name]));

function Figure({ regions, skin, selected, secondary = [], onSelect, label, x = 0, showHead = true }) {
  return (
    <g transform={`translate(${x} 0)`} aria-label={label}>
      {showHead && <circle className="skin" cx="100" cy="30" r="19" />}
      <path className="skin" d={skin} />
      {regions.map((r, i) => {
        const El = r.el;
        const on = Array.isArray(selected) ? selected.includes(r.m) : selected === r.m;
        const cls = `m ${on ? 'on' : secondary.includes(r.m) ? 'sec' : ''}`;
        const interactive = !!onSelect;
        return (
          <El key={i} {...r.p} className={cls}
            {...(interactive ? { tabIndex: i % 2 === 0 ? 0 : -1, role: 'button', 'aria-label': NAME[r.m], 'aria-pressed': on, onClick: () => onSelect(r.m), onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(r.m)) } : { style: { cursor: 'default' } })}>
            <title>{NAME[r.m]}</title>
          </El>
        );
      })}
    </g>
  );
}

export function BodyMap({ selected, secondary = [], onSelect, height = 420, views = ['front', 'back'] }) {
  const w = views.length * 200;
  return (
    <svg className="bodymap" viewBox={`0 0 ${w} 400`} style={{ width: '100%', maxHeight: height }} role="group" aria-label="Interactive muscle map">
      {views.includes('front') && <Figure regions={FRONT} skin={SKIN_FRONT} selected={selected} secondary={secondary} onSelect={onSelect} label="Front view" x={0} />}
      {views.includes('back') && <Figure regions={BACK} skin={SKIN_BACK} selected={selected} secondary={secondary} onSelect={onSelect} label="Back view" x={views.includes('front') ? 200 : 0} />}
      {views.length === 2 && <>
        <text x="100" y="396" textAnchor="middle" fill="#5f626b" fontSize="11" fontWeight="700" letterSpacing="2">FRONT</text>
        <text x="300" y="396" textAnchor="middle" fill="#5f626b" fontSize="11" fontWeight="700" letterSpacing="2">BACK</text>
      </>}
    </svg>
  );
}

const EQUIP_ICON = { barbell: '🏋️', dumbbell: '💪', machine: '⚙️', cable: '🔗', bodyweight: '🤸', kettlebell: '🔔', band: '🎗️' };
const BACK_MUSCLES = ['back', 'triceps', 'glutes', 'hamstrings'];

// Illustration: highlighted primary/secondary muscles on the relevant view.
export function ExerciseArt({ exercise, height }) {
  const view = BACK_MUSCLES.includes(exercise.primary) ? 'back' : 'front';
  return (
    <div className="ex-art" style={height ? { height } : undefined}>
      <BodyMap selected={exercise.primary} secondary={exercise.secondary} views={[view]} height={height || 220} />
      <span className="badge" style={{ position: 'absolute', top: 10, left: 10 }}>{EQUIP_ICON[exercise.equipment]} {exercise.equipment}</span>
      <span className="badge orange" style={{ position: 'absolute', top: 10, right: 10 }}>{['', 'Beginner', 'Intermediate', 'Advanced'][exercise.difficulty]}</span>
    </div>
  );
}

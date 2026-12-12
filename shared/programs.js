// Training programs for the four ALPHA MUSCLES pathways.
// Each exercise entry: { id, sets, reps: [min,max], rest (s), technique?, group? }

const e = (id, sets, reps, rest = 90, opts = {}) => ({ id, sets, reps, rest, ...opts });

export const LEVELS = [
  { id: 'beginner', n: 1, name: 'Beginner', tag: 'FOUNDATION', color: '#22c55e',
    summary: 'Learn the gym, master the basic movement patterns and build the habit. Full-body training 3–4 days per week.',
    features: ['Gym introduction', 'Exercise tutorials', 'Correct technique', 'Full-body programs', '3 & 4-day plans', 'Nutrition basics', 'Weight tracking', 'Habit building', 'Rest & recovery'] },
  { id: 'intermediate', n: 2, name: 'Intermediate', tag: 'BUILD', color: '#3b82f6',
    summary: 'Consistent lifters ready for splits, structured hypertrophy and progressive overload.',
    features: ['Upper/Lower split', 'Push/Pull/Legs', 'Hypertrophy training', 'Progressive overload', 'Strength development', 'Advanced variations', 'Calorie tracking', 'Weekly reports'] },
  { id: 'advanced', n: 3, name: 'Advanced', tag: 'DOMINATE', color: '#a855f7',
    summary: 'Periodised bodybuilding splits, intensity techniques and volume management for experienced athletes.',
    features: ['Bodybuilding splits', 'Periodisation', 'Volume management', 'Supersets & drop sets', 'Advanced progression', 'Specialisation', 'Recovery monitoring', 'Performance analytics'] },
  { id: 'professional', n: 4, name: 'Professional', tag: 'ELITE', color: '#ff6a00',
    summary: 'For serious bodybuilders: individualised periodisation, competition-prep education and fatigue management.',
    features: ['Personalised programs', 'Competition prep education', 'Advanced techniques', 'Individual muscle development', 'Periodised strength', 'Advanced nutrition', 'Fatigue management', 'Pro dashboard'] },
];

export const PROGRAMS = [
  // ================= BEGINNER =================
  {
    id: 'beg-fullbody-3', level: 'beginner', name: 'Alpha Foundation — 3-Day Full Body', daysPerWeek: 3,
    schedule: [1, 3, 5], goals: ['muscle', 'fat_loss', 'strength', 'general'],
    description: 'Alternate Workout A and B on Monday, Wednesday and Friday. Every major muscle is trained three times per week with simple, safe exercises.',
    progression: 'When you hit the top of the rep range on all sets, add the smallest available weight next session.',
    days: [
      { key: 'A', name: 'Full Body A', focus: 'Squat · Push · Pull', exercises: [
        e('goblet-squat', 3, [8, 12], 90), e('machine-chest-press', 3, [8, 12], 90), e('lat-pulldown', 3, [8, 12], 90),
        e('dumbbell-rdl', 2, [10, 12], 90), e('lateral-raise', 2, [12, 15], 60), e('plank', 2, [20, 40], 45) ] },
      { key: 'B', name: 'Full Body B', focus: 'Hinge · Press · Row', exercises: [
        e('leg-press', 3, [10, 12], 90), e('seated-dumbbell-press', 3, [8, 12], 90), e('seated-cable-row', 3, [8, 12], 90),
        e('glute-bridge', 2, [12, 15], 60), e('dumbbell-curl', 2, [10, 12], 60), e('triceps-pushdown', 2, [10, 12], 60), e('dead-bug', 2, [8, 10], 45) ] },
      { key: 'C', name: 'Full Body A (repeat)', focus: 'Squat · Push · Pull', exercises: [
        e('goblet-squat', 3, [8, 12], 90), e('incline-dumbbell-press', 3, [8, 12], 90), e('one-arm-dumbbell-row', 3, [8, 12], 90),
        e('lying-leg-curl', 2, [10, 12], 60), e('face-pull', 2, [12, 15], 60), e('standing-calf-raise', 2, [12, 15], 45) ] },
    ],
  },
  {
    id: 'beg-fullbody-4', level: 'beginner', name: 'Alpha Foundation — 4-Day Upper/Lower Intro', daysPerWeek: 4,
    schedule: [1, 2, 4, 5], goals: ['muscle', 'strength', 'general', 'fat_loss'],
    description: 'Four short sessions per week split into upper- and lower-body days. A gentle bridge between full-body and split training.',
    progression: 'Add a rep each week until you reach the top of the range, then increase the weight.',
    days: [
      { key: 'U1', name: 'Upper 1', focus: 'Chest · Back · Arms', exercises: [
        e('dumbbell-bench-press', 3, [8, 12]), e('lat-pulldown', 3, [8, 12]), e('seated-dumbbell-press', 2, [8, 12]),
        e('seated-cable-row', 2, [10, 12]), e('dumbbell-curl', 2, [10, 12], 60), e('triceps-pushdown', 2, [10, 12], 60) ] },
      { key: 'L1', name: 'Lower 1', focus: 'Quads · Glutes · Core', exercises: [
        e('goblet-squat', 3, [8, 12]), e('dumbbell-rdl', 3, [10, 12]), e('leg-extension', 2, [12, 15], 60),
        e('lying-leg-curl', 2, [12, 15], 60), e('standing-calf-raise', 2, [12, 15], 45), e('plank', 2, [30, 45], 45) ] },
      { key: 'U2', name: 'Upper 2', focus: 'Shoulders · Back · Chest', exercises: [
        e('machine-chest-press', 3, [8, 12]), e('one-arm-dumbbell-row', 3, [8, 12]), e('lateral-raise', 3, [12, 15], 60),
        e('push-up', 2, [8, 15], 60), e('face-pull', 2, [12, 15], 60), e('hammer-curl', 2, [10, 12], 60) ] },
      { key: 'L2', name: 'Lower 2', focus: 'Hinge · Single-leg · Calves', exercises: [
        e('leg-press', 3, [10, 12]), e('walking-lunge', 2, [8, 10]), e('glute-bridge', 3, [12, 15], 60),
        e('seated-leg-curl', 2, [12, 15], 60), e('seated-calf-raise', 2, [12, 15], 45), e('dead-bug', 2, [8, 10], 45) ] },
    ],
  },

  // ================= INTERMEDIATE =================
  {
    id: 'int-upper-lower', level: 'intermediate', name: 'Alpha Build — Upper/Lower Power-Hypertrophy', daysPerWeek: 4,
    schedule: [1, 2, 4, 5], goals: ['muscle', 'strength', 'general', 'fat_loss'],
    description: 'Two heavier strength-focused days and two higher-rep hypertrophy days. Each muscle trained twice per week.',
    progression: 'Double progression: when all sets reach the top of the range, add 2.5 kg (upper) or 5 kg (lower).',
    days: [
      { key: 'UP', name: 'Upper Strength', focus: 'Heavy press & row', exercises: [
        e('barbell-bench-press', 4, [5, 8], 150), e('barbell-row', 4, [6, 8], 120), e('overhead-press', 3, [6, 8], 120),
        e('pull-up', 3, [6, 10], 120), e('barbell-curl', 2, [8, 10], 75), e('skull-crusher', 2, [8, 10], 75) ] },
      { key: 'LP', name: 'Lower Strength', focus: 'Heavy squat & hinge', exercises: [
        e('back-squat', 4, [5, 8], 180), e('romanian-deadlift', 3, [6, 8], 150), e('leg-press', 3, [8, 12], 120),
        e('lying-leg-curl', 3, [8, 12], 75), e('standing-calf-raise', 4, [8, 12], 60), e('hanging-leg-raise', 3, [8, 12], 60) ] },
      { key: 'UH', name: 'Upper Hypertrophy', focus: 'Volume & pump', exercises: [
        e('incline-dumbbell-press', 4, [8, 12]), e('chest-supported-row', 4, [10, 12]), e('cable-fly', 3, [12, 15], 60),
        e('lat-pulldown', 3, [10, 12]), e('lateral-raise', 4, [12, 20], 45), e('incline-dumbbell-curl', 3, [10, 15], 60), e('overhead-triceps-extension', 3, [10, 15], 60) ] },
      { key: 'LH', name: 'Lower Hypertrophy', focus: 'Volume & single-leg', exercises: [
        e('hack-squat', 4, [8, 12], 120), e('hip-thrust', 3, [8, 12], 90), e('bulgarian-split-squat', 3, [8, 12], 90),
        e('seated-leg-curl', 3, [10, 15], 60), e('leg-extension', 3, [12, 15], 60), e('seated-calf-raise', 4, [12, 20], 45), e('cable-crunch', 3, [10, 15], 60) ] },
    ],
  },
  {
    id: 'int-ppl', level: 'intermediate', name: 'Alpha Build — Push/Pull/Legs', daysPerWeek: 6,
    schedule: [1, 2, 3, 4, 5, 6], goals: ['muscle', 'general'],
    description: 'The classic hypertrophy split. Run it 3 days per week (once through) or 6 days (twice through) depending on recovery.',
    progression: 'Track every set. Beat last week’s reps or load on at least one set of every exercise.',
    days: [
      { key: 'PUSH', name: 'Push', focus: 'Chest · Shoulders · Triceps', exercises: [
        e('barbell-bench-press', 4, [6, 10], 150), e('seated-dumbbell-press', 3, [8, 12], 90), e('incline-dumbbell-press', 3, [8, 12], 90),
        e('lateral-raise', 4, [12, 20], 45), e('triceps-pushdown', 3, [10, 15], 60), e('overhead-triceps-extension', 3, [10, 15], 60) ] },
      { key: 'PULL', name: 'Pull', focus: 'Back · Rear delts · Biceps', exercises: [
        e('pull-up', 4, [6, 10], 120), e('barbell-row', 3, [6, 10], 120), e('seated-cable-row', 3, [10, 12], 90),
        e('face-pull', 3, [12, 20], 60), e('barbell-curl', 3, [8, 12], 60), e('hammer-curl', 3, [10, 15], 60) ] },
      { key: 'LEGS', name: 'Legs', focus: 'Quads · Hamstrings · Glutes · Calves', exercises: [
        e('back-squat', 4, [6, 10], 180), e('romanian-deadlift', 3, [8, 10], 120), e('leg-press', 3, [10, 15], 120),
        e('lying-leg-curl', 3, [10, 15], 60), e('standing-calf-raise', 4, [10, 15], 60), e('plank', 3, [30, 60], 45) ] },
    ],
  },

  // ================= ADVANCED =================
  {
    id: 'adv-bodybuilding-5', level: 'advanced', name: 'Alpha Dominate — 5-Day Bodybuilding Split', daysPerWeek: 5,
    schedule: [1, 2, 3, 4, 5], goals: ['muscle', 'competition'],
    description: 'High-volume body-part split with supersets and drop sets on isolation work. Built-in deload every 5th week.',
    progression: 'Weeks 1–4: add a set to one exercise per muscle each week (volume ramp). Week 5: deload — halve sets, keep loads.',
    periodization: [
      { week: 1, label: 'Accumulation 1', rir: '3 RIR', volume: 1.0 }, { week: 2, label: 'Accumulation 2', rir: '2 RIR', volume: 1.1 },
      { week: 3, label: 'Intensification', rir: '1–2 RIR', volume: 1.2 }, { week: 4, label: 'Overreach', rir: '0–1 RIR', volume: 1.3 },
      { week: 5, label: 'Deload', rir: '4 RIR', volume: 0.5 } ],
    days: [
      { key: 'CH', name: 'Chest & Triceps', focus: 'Pressing power + arm detail', exercises: [
        e('barbell-bench-press', 4, [6, 8], 150), e('incline-dumbbell-press', 4, [8, 10], 120), e('chest-dip', 3, [8, 12], 90),
        e('cable-fly', 3, [12, 15], 45, { group: 'A', technique: 'superset' }), e('push-up', 3, [10, 20], 60, { group: 'A', technique: 'superset' }),
        e('skull-crusher', 3, [8, 12], 75), e('triceps-pushdown', 3, [10, 15], 60, { technique: 'drop set' }) ] },
      { key: 'BK', name: 'Back & Rear Delts', focus: 'Width & thickness', exercises: [
        e('deadlift', 3, [4, 6], 180), e('pull-up', 4, [6, 10], 120), e('chest-supported-row', 4, [8, 12], 90),
        e('lat-pulldown', 3, [10, 12], 75, { technique: 'drop set' }), e('reverse-pec-deck', 3, [12, 20], 45, { group: 'A', technique: 'superset' }),
        e('face-pull', 3, [15, 20], 45, { group: 'A', technique: 'superset' }) ] },
      { key: 'LG', name: 'Legs', focus: 'Quad & glute volume', exercises: [
        e('back-squat', 4, [6, 8], 180), e('hack-squat', 3, [8, 12], 120), e('romanian-deadlift', 3, [8, 10], 120),
        e('leg-extension', 3, [12, 15], 45, { group: 'A', technique: 'superset' }), e('lying-leg-curl', 3, [10, 15], 45, { group: 'A', technique: 'superset' }),
        e('standing-calf-raise', 5, [8, 15], 60) ] },
      { key: 'SH', name: 'Shoulders & Abs', focus: '3D delts', exercises: [
        e('overhead-press', 4, [6, 8], 150), e('arnold-press', 3, [8, 12], 90), e('lateral-raise', 4, [12, 20], 45, { technique: 'drop set' }),
        e('cable-lateral-raise', 3, [12, 15], 45), e('reverse-pec-deck', 3, [15, 20], 45), e('hanging-leg-raise', 3, [10, 15], 60), e('cable-crunch', 3, [12, 15], 60) ] },
      { key: 'AR', name: 'Arms & Calves', focus: 'Specialisation pump', exercises: [
        e('close-grip-bench', 3, [6, 10], 120), e('barbell-curl', 3, [8, 10], 75),
        e('incline-dumbbell-curl', 3, [10, 12], 45, { group: 'A', technique: 'superset' }), e('overhead-triceps-extension', 3, [10, 12], 45, { group: 'A', technique: 'superset' }),
        e('hammer-curl', 3, [10, 15], 60), e('wrist-curl', 2, [15, 25], 45), e('seated-calf-raise', 4, [12, 20], 45) ] },
    ],
  },
  {
    id: 'adv-arm-specialization', level: 'advanced', name: 'Alpha Dominate — Arm Specialisation Block', daysPerWeek: 4,
    schedule: [1, 2, 4, 5], goals: ['muscle'],
    description: 'A 6-week specialisation block: arms trained 4× per week with maintenance volume for everything else.',
    progression: 'Add 1 set per arm exercise every two weeks. Keep all other muscles at maintenance.',
    days: [
      { key: 'UA', name: 'Upper + Arms A', focus: 'Heavy arms', exercises: [
        e('barbell-bench-press', 3, [6, 8], 150), e('barbell-row', 3, [6, 8], 120), e('close-grip-bench', 3, [6, 10], 120),
        e('barbell-curl', 4, [6, 10], 90), e('skull-crusher', 3, [8, 12], 75), e('hammer-curl', 3, [10, 12], 60) ] },
      { key: 'LA', name: 'Lower + Arms Pump', focus: 'Maintenance legs, arm pump', exercises: [
        e('back-squat', 3, [6, 8], 180), e('romanian-deadlift', 3, [8, 10], 120), e('standing-calf-raise', 3, [10, 15], 60),
        e('cable-curl', 3, [12, 15], 45, { group: 'A', technique: 'superset' }), e('triceps-pushdown', 3, [12, 15], 45, { group: 'A', technique: 'superset' }) ] },
      { key: 'UB', name: 'Upper + Arms B', focus: 'Stretch-focused arms', exercises: [
        e('incline-dumbbell-press', 3, [8, 12], 90), e('pull-up', 3, [6, 10], 120), e('lateral-raise', 3, [12, 20], 45),
        e('incline-dumbbell-curl', 4, [10, 12], 60), e('overhead-triceps-extension', 4, [10, 12], 60), e('reverse-curl', 3, [10, 15], 45) ] },
      { key: 'LB', name: 'Lower + Arms Density', focus: 'Drop sets', exercises: [
        e('leg-press', 3, [10, 12], 120), e('lying-leg-curl', 3, [10, 12], 60), e('hip-thrust', 3, [8, 12], 90),
        e('preacher-curl', 3, [8, 12], 60, { technique: 'drop set' }), e('bench-dip', 3, [10, 20], 60), e('wrist-curl', 2, [15, 25], 45) ] },
    ],
  },

  // ================= PROFESSIONAL =================
  {
    id: 'pro-dup-ppl', level: 'professional', name: 'Alpha Elite — Undulating PPL (6-Day)', daysPerWeek: 6,
    schedule: [1, 2, 3, 4, 5, 6], goals: ['muscle', 'strength', 'competition'],
    description: 'Daily undulating periodisation: heavy (4–6), moderate (8–10) and metabolic (12–20) exposures for every muscle each week. Autoregulate with RIR and the readiness score.',
    progression: '4-week mesocycles: week 1 at 3 RIR → week 4 at 0–1 RIR, then deload. Re-test top sets each mesocycle, never max-test while fatigued.',
    periodization: [
      { week: 1, label: 'Base', rir: '3 RIR', volume: 1.0 }, { week: 2, label: 'Build', rir: '2 RIR', volume: 1.1 },
      { week: 3, label: 'Peak volume', rir: '1 RIR', volume: 1.2 }, { week: 4, label: 'Overreach', rir: '0–1 RIR', volume: 1.25 },
      { week: 5, label: 'Deload', rir: '4+ RIR', volume: 0.5 } ],
    days: [
      { key: 'PH', name: 'Push — Heavy', focus: 'Strength exposure', exercises: [
        e('barbell-bench-press', 5, [4, 6], 180), e('overhead-press', 4, [4, 6], 180), e('chest-dip', 3, [6, 8], 120),
        e('lateral-raise', 4, [12, 15], 45), e('skull-crusher', 3, [6, 8], 90) ] },
      { key: 'PLH', name: 'Pull — Heavy', focus: 'Strength exposure', exercises: [
        e('deadlift', 4, [3, 5], 240), e('pull-up', 4, [5, 8], 150), e('barbell-row', 4, [5, 8], 120),
        e('face-pull', 3, [15, 20], 45), e('barbell-curl', 3, [6, 8], 90) ] },
      { key: 'LH', name: 'Legs — Heavy', focus: 'Strength exposure', exercises: [
        e('back-squat', 5, [4, 6], 240), e('romanian-deadlift', 4, [5, 8], 180), e('leg-press', 3, [8, 10], 120),
        e('standing-calf-raise', 4, [6, 10], 60), e('ab-wheel', 3, [6, 10], 60) ] },
      { key: 'PV', name: 'Push — Volume', focus: 'Hypertrophy & metabolic', exercises: [
        e('incline-dumbbell-press', 4, [8, 10], 90), e('machine-chest-press', 3, [10, 12], 90, { technique: 'drop set' }), e('cable-fly', 3, [12, 20], 45),
        e('cable-lateral-raise', 4, [15, 20], 30, { technique: 'drop set' }), e('overhead-triceps-extension', 3, [12, 15], 45, { group: 'A', technique: 'superset' }),
        e('triceps-pushdown', 3, [15, 20], 45, { group: 'A', technique: 'superset' }) ] },
      { key: 'PLV', name: 'Pull — Volume', focus: 'Hypertrophy & metabolic', exercises: [
        e('lat-pulldown', 4, [10, 12], 90), e('chest-supported-row', 4, [10, 12], 90), e('one-arm-dumbbell-row', 3, [12, 15], 60),
        e('reverse-pec-deck', 4, [15, 20], 30, { technique: 'drop set' }), e('incline-dumbbell-curl', 3, [10, 12], 45, { group: 'A', technique: 'superset' }),
        e('hammer-curl', 3, [12, 15], 45, { group: 'A', technique: 'superset' }) ] },
      { key: 'LV', name: 'Legs — Volume', focus: 'Hypertrophy & metabolic', exercises: [
        e('hack-squat', 4, [10, 12], 120), e('bulgarian-split-squat', 3, [10, 12], 90), e('hip-thrust', 3, [10, 12], 90),
        e('leg-extension', 3, [15, 20], 45, { technique: 'drop set' }), e('seated-leg-curl', 4, [12, 15], 60),
        e('seated-calf-raise', 4, [15, 20], 45), e('cable-crunch', 3, [12, 15], 45) ] },
    ],
  },
  {
    id: 'pro-weakpoint', level: 'professional', name: 'Alpha Elite — Weak-Point Focus (Delts & Back)', daysPerWeek: 5,
    schedule: [1, 2, 3, 5, 6], goals: ['muscle', 'competition'],
    description: 'Individual muscle development: delts and lats trained 3× per week with frequency and intensity techniques, everything else at maintenance. Swap the focus muscles to suit your physique assessment.',
    progression: 'Track weekly sets for focus muscles (target 18–24) vs maintenance (6–8). Reduce if readiness drops below 60 for 3+ days.',
    days: [
      { key: 'W1', name: 'Delts & Back A', focus: 'Weak-point priority', exercises: [
        e('cable-lateral-raise', 4, [12, 15], 45), e('pull-up', 4, [6, 10], 120), e('seated-dumbbell-press', 3, [8, 10], 90),
        e('chest-supported-row', 3, [8, 12], 90), e('reverse-pec-deck', 3, [15, 20], 45, { technique: 'drop set' }) ] },
      { key: 'W2', name: 'Legs (Maintenance)', focus: 'Maintain', exercises: [
        e('hack-squat', 3, [8, 10], 150), e('romanian-deadlift', 3, [8, 10], 120), e('leg-extension', 2, [12, 15], 60),
        e('seated-leg-curl', 2, [12, 15], 60), e('standing-calf-raise', 3, [10, 15], 60) ] },
      { key: 'W3', name: 'Chest & Arms + Delts', focus: 'Maintain + delt frequency', exercises: [
        e('incline-dumbbell-press', 3, [8, 10], 120), e('cable-fly', 2, [12, 15], 60), e('lateral-raise', 4, [15, 20], 30, { technique: 'drop set' }),
        e('barbell-curl', 3, [8, 12], 60, { group: 'A', technique: 'superset' }), e('triceps-pushdown', 3, [10, 15], 60, { group: 'A', technique: 'superset' }) ] },
      { key: 'W4', name: 'Delts & Back B', focus: 'Weak-point priority', exercises: [
        e('overhead-press', 4, [5, 8], 150), e('lat-pulldown', 4, [10, 12], 90), e('arnold-press', 3, [10, 12], 90),
        e('seated-cable-row', 3, [10, 12], 90), e('face-pull', 3, [15, 20], 45) ] },
      { key: 'W5', name: 'Full Body Pump', focus: 'Metabolic finisher', exercises: [
        e('leg-press', 3, [12, 15], 90), e('machine-chest-press', 3, [12, 15], 60), e('one-arm-dumbbell-row', 3, [12, 15], 60),
        e('cable-lateral-raise', 4, [15, 20], 30), e('hanging-leg-raise', 3, [10, 15], 45) ] },
    ],
  },
];

export const PROGRAM_MAP = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));
export const programsForLevel = (level) => PROGRAMS.filter((p) => p.level === level);

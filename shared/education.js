// Educational lessons. Each lesson grants XP once when marked complete.

export const LESSONS = [
  // Beginner
  { id: 'gym-intro', level: 'beginner', title: 'Your First Week in the Gym', minutes: 4, body: [
    'Walk the floor before you train: find the free-weight area, cable stations, machines, racks and the stretching zone.',
    'Gym etiquette: re-rack your weights, wipe equipment after use, don’t rest on a machine someone is waiting for, and ask “how many sets left?” to share.',
    'Every session follows the same structure: 5–10 min warm-up (light cardio + lighter sets of your first exercise), the main workout, then an optional cool-down.',
    'Start lighter than you think. For the first two weeks, pick weights you could lift 3–4 more reps than prescribed. Technique first, load later.' ] },
  { id: 'technique-basics', level: 'beginner', title: 'The 6 Movement Patterns', minutes: 5, body: [
    'Almost every exercise is a variation of six patterns: squat, hinge, horizontal push, horizontal pull, vertical push and vertical pull. Add carries and core work and you have a complete program.',
    'Squat: knees and hips bend together (goblet squat, leg press). Hinge: hips go back with a flat back (RDL, deadlift).',
    'Push: move weight away from the body (bench press, shoulder press). Pull: bring weight toward the body (rows, pulldowns).',
    'Control every rep: 2–3 seconds down, a brief pause, then a strong lift. Full range of motion builds more muscle than heavy partial reps.' ] },
  { id: 'nutrition-basics', level: 'beginner', title: 'Nutrition in Plain English', minutes: 5, body: [
    'Calories decide whether you gain or lose weight. Protein decides how much of that is muscle.',
    'Aim for 1.6–2.2 g of protein per kg of body weight daily, spread over 3–5 meals. Good sources: chicken, fish, eggs, Greek yogurt, lean beef, tofu, lentils.',
    'Fill half your plate with vegetables and fruit, a quarter with protein, a quarter with carbohydrates like rice, potatoes, oats or whole-grain bread.',
    'Drink water through the day — roughly 30–35 ml per kg of body weight, more when you sweat.' ] },
  { id: 'habit-building', level: 'beginner', title: 'Building the Habit', minutes: 3, body: [
    'Consistency beats intensity. Three average workouts every week for a year beat six perfect workouts for one month.',
    'Schedule workouts like appointments. Use the ALPHA planner and pick fixed days.',
    'Make it easy to start: pack your bag the night before, train at the same time of day, and track every session — streaks are motivating.',
    'Missed a day? Never miss two in a row. Just do the next scheduled workout.' ] },
  { id: 'recovery-basics', level: 'beginner', title: 'Rest & Recovery', minutes: 3, body: [
    'Muscle grows while you recover, not while you train. Sleep 7–9 hours — it is the most powerful recovery tool you have.',
    'Leave at least one day between training the same muscles hard as a beginner. Light walking on rest days helps recovery.',
    'Muscle soreness (DOMS) is normal in the first weeks and fades as you adapt. Sharp or joint pain is not — stop and get it checked.' ] },

  // Intermediate
  { id: 'progressive-overload', level: 'intermediate', title: 'Progressive Overload', minutes: 5, body: [
    'To keep growing, the training stimulus has to increase over time: more weight, more reps, more sets, or better technique and control.',
    'Double progression: pick a rep range (e.g. 8–12). Add reps each session; when every set reaches 12, add weight and start again at 8.',
    'Small jumps win: 2.5 kg on upper-body lifts and 5 kg on lower-body lifts are plenty. ALPHA suggests your next load automatically from your logged sets.',
    'Log everything. You can’t progressively overload what you don’t measure.' ] },
  { id: 'hypertrophy-science', level: 'intermediate', title: 'How Muscles Grow', minutes: 5, body: [
    'Hypertrophy is driven mainly by mechanical tension: sets taken close to failure (0–3 reps in reserve) through a full range of motion.',
    'Weekly volume matters: around 10–20 hard sets per muscle per week works for most intermediates.',
    'Rep ranges from about 5 to 30 can all build muscle if sets are hard enough. Use heavier ranges on compounds, lighter on isolation work.',
    'Training each muscle twice per week tends to beat once per week at equal volume.' ] },
  { id: 'splits-explained', level: 'intermediate', title: 'Choosing a Split', minutes: 4, body: [
    'Upper/Lower (4 days): balanced, each muscle twice per week, plenty of recovery. Ideal for strength + size.',
    'Push/Pull/Legs (3 or 6 days): groups muscles that work together. 6 days gives high frequency but needs excellent recovery.',
    'The best split is the one you can attend consistently. Choose based on how many days you can reliably train.' ] },

  // Advanced
  { id: 'periodization', level: 'advanced', title: 'Periodisation & Mesocycles', minutes: 6, body: [
    'Periodisation organises training into blocks. A mesocycle (4–6 weeks) ramps volume and effort, then ends with a deload.',
    'Linear block: hypertrophy (8–12 reps) → strength (4–6 reps) → peak. Undulating: vary rep ranges within the week.',
    'Use reps in reserve (RIR) to manage effort: start a block at 3 RIR and finish at 0–1 RIR before deloading.',
    'Deload: cut sets roughly in half for one week while keeping loads moderate. Joints, connective tissue and the nervous system recover; performance rebounds.' ] },
  { id: 'intensity-techniques', level: 'advanced', title: 'Supersets, Drop Sets & Intensity', minutes: 5, body: [
    'Superset: two exercises back to back with no rest (often antagonists like biceps/triceps). Saves time and increases density.',
    'Drop set: reach near-failure, immediately reduce the weight by 20–30% and continue. Use on the last set of an isolation exercise.',
    'Rest-pause: take a set near failure, rest 15 seconds, do a few more reps. Repeat 2–3 times.',
    'Use intensity techniques sparingly — mostly on machines and isolation work, not heavy barbell compounds. They add fatigue quickly.' ] },
  { id: 'volume-management', level: 'advanced', title: 'Managing Training Volume', minutes: 4, body: [
    'MV (maintenance volume) ~6 sets/week. MEV (minimum effective) ~8–10. MAV (adaptive) ~12–20. MRV (maximum recoverable) varies per person.',
    'Start a block near MEV and add sets weekly. If performance drops, sleep suffers or joints ache, you are near MRV — deload.',
    'ALPHA counts your weekly hard sets per muscle on the Progress page so you can see where you are.' ] },

  // Professional
  { id: 'comp-prep', level: 'professional', title: 'Competition Preparation Overview', minutes: 7, body: [
    'A typical bodybuilding prep lasts 16–24 weeks. Start lean enough that you only need to lose about 0.5–1% of body weight per week.',
    'Prioritise keeping muscle: high protein (2.2–3.1 g/kg of lean mass), maintained training intensity, and a gradual calorie deficit.',
    'Phases: off-season (lean gain) → prep (deficit) → peak week → show day → reverse diet (gradual return to maintenance).',
    'Peak week manipulations of water and sodium are risky and best guided by an experienced coach. Never use diuretics or extreme dehydration — they are dangerous.',
    'Work with a qualified coach and get regular medical check-ups during prep. Posing practice should start early — it is a skill.' ] },
  { id: 'fatigue-management', level: 'professional', title: 'Recovery & Fatigue Management', minutes: 5, body: [
    'Track readiness daily: sleep, soreness, energy and stress. ALPHA turns your check-ins into a 0–100 readiness score.',
    'Readiness under 50 for several days, falling strength and poor sleep are signs of accumulated fatigue. Reduce volume or deload.',
    'Manage life stress, sleep timing and nutrition around training. Elite results come from elite recovery.' ] },
  { id: 'advanced-nutrition', level: 'professional', title: 'Advanced Nutrition Planning', minutes: 6, body: [
    'Set calories from your measured trend: if your weekly average weight is not moving as planned for 2 weeks, adjust intake by 5–10%.',
    'Carbohydrate timing: place more carbs around training for performance. Keep fats at least 0.6 g/kg for hormonal health.',
    'Refeeds and diet breaks (1–2 weeks at maintenance) can help adherence during long deficits.',
    'Supplements with good evidence: creatine monohydrate (3–5 g/day), caffeine, vitamin D if deficient, and protein powder for convenience.' ] },
];

export const LESSON_MAP = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

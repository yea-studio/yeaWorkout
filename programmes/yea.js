/*
 * Yea's programme: gym strength that supports tennis and climbing.
 * Two sessions a week. Session A is the shoulder-care, back and core day;
 * Session B is the main push/pull strength day.
 * Lower back is sensitive: no loaded spinal flexion, core work is anti-movement
 * (dead bug, Pallof, carries), and overhead pressing is braced or seated.
 * Ongoing: no fixed length, check in whenever you like.
 *
 * Shared exercises live in programmes/exercises.js.
 */
(window.PROGRAMMES = window.PROGRAMMES || {}).yea = {
  id: 'yea',
  name: 'Yea',
  version: 1,
  title: 'Strong for tennis and climbing',
  // No fixed length: an ongoing plan, check in whenever you like.
  ongoing: true,
  weeks: 520,
  sessionsPerWeek: { min: 1, target: 2 },

  sport: {
    kinds: [
      { id: 'tennis', name: 'Tennis', icon: '🎾' },
      { id: 'climb', name: 'Climbing', icon: '🧗' },
    ],
    tagline: 'Your plan to get stronger for tennis and climbing, and keep your shoulders and lower back happy.',
    daysQ: 'Which days do you usually play tennis or climb?',
    tip: 'Tip: try not to put Session B the day before climbing. You can change this any time under Share → Settings.',
    dayTitle: 'Tennis or climbing day',
    dayNote: 'Enjoy it. Log it afterwards so we can see how gym, tennis and climbing fit together.',
    mapNote: 'Tennis and climbing add a lot of shoulder, forearm and trunk work on top of this.',
    log: 'tennis or a climb', short: 'tennis/climbing', legend: 'tennis/climb',
    note: 'How it went, anything sore (back, shoulder, elbow)…',
  },

  about: [
    'Two gym sessions a week. If you only make it once, alternate: A one week, B the next.',
    'Session A is shoulder care, upper back and core. It is lighter, so it fits the day before tennis or climbing. Session B is the heavier push and pull day: keep it away from the day before climbing if you can.',
    'Lower back first: brace your belly on every standing lift, and never chase a rep with your back arching. Any ache in the lower back during or after an exercise, skip it and note why.',
    'Weights start from what you already lift and you can change them before any set. If a set ends with more than 3 reps left in the tank, go up next set. If form breaks, go down.',
    'When you hit the top of the rep range on every set with good form, go up next time.',
    'Muscle soreness for 1–2 days is normal. Sharp pain, or pain in a joint (shoulder, elbow, lower back), is not.',
  ],

  goals: [
    { id: 'consistency', text: 'Turn up: at least 1 gym session every week', adherence: true, target: 80 },
  ],

  // Optional benchmarks: record them whenever you check in (start of Session B, after warm-up).
  tests: [
    { id: 'pullups', name: 'Pull-ups', unit: 'reps', how: 'Full pull-ups from a still dead hang, chin over the bar. Max clean reps.' },
    { id: 'plank', name: 'Front plank', unit: 's', how: 'On forearms, body straight, belly braced. Stop when your hips sag or your lower back feels it.' },
    { id: 'pallof_hold', name: 'Pallof hold', unit: 's', how: 'Your usual Pallof weight, arms straight out, hold as long as you can without twisting. Weaker side.' },
    { id: 'farmer', name: 'Farmer carry weight', unit: 'kg', how: 'Heaviest weight per hand you can carry for 40 s, standing tall.' },
  ],

  feelQuestions: [
    { id: 'energy', text: 'Energy in sessions' },
    { id: 'tennis', text: 'How tennis feels compared with before' },
    { id: 'climbing', text: 'How climbing feels compared with before' },
    { id: 'back', text: 'Lower back feels fine' },
    { id: 'shoulders', text: 'Shoulders and elbows feel fine' },
    { id: 'enjoyment', text: 'Enjoying the sessions' },
  ],

  checkins: [],

  warmup: {
    duration: 8,
    items: [],
  },

  phases: [
    {
      id: 'p1', name: 'Programme · Ongoing', weeks: [1, 520],
      focus: 'Add weight or reps when every set is clean at the top of the range. Shoulder care and core every week.',
      sessions: [
        {
          id: 'A', name: 'Session A · Shoulders, back + core', minutes: 45, priority: true,
          blocks: [
            { ex: 'seated_cable_row', sets: 3, reps: '10', rest: 60, note: 'Cable, band, or one-arm dumbbell row: whichever is free.' },
            { ex: 'face_pull', sets: 3, reps: '15', rest: 45, note: 'No cable free? Band pull-apart, same sets and reps.' },
            { ex: 'band_external_rotation', sets: 2, reps: '12 / arm', rest: 30, note: 'Light band or a 1–3 kg dumbbell.' },
            { ex: 'pallof_press', sets: 3, reps: '10 / side', rest: 45 },
            { ex: 'dead_bug', sets: 3, reps: '8 / side', rest: 45 },
            { ex: 'farmer_carry', sets: 3, reps: '30–40 s', rest: 60 },
            { ex: 'biceps_curl', sets: 2, reps: '12', rest: 45, note: 'Optional. Only if you want some arm work: skip it with reason “optional” otherwise.' },
          ],
        },
        {
          id: 'B', name: 'Session B · Push + pull strength', minutes: 40,
          blocks: [
            { ex: 'db_bench_press', sets: 3, reps: '6–10', rest: 90, kg: 20, note: 'You do 20 kg × 10 or 25 kg × 6 per dumbbell. Pick the weight before each set.' },
            { ex: 'pullup', sets: 3, reps: '5–8', rest: 120, note: 'Assisted machine or band if you can’t get 5: log the assistance in kg.' },
            { ex: 'military_press', sets: 3, reps: '8–10', rest: 90, kg: 10, note: 'Brace hard. Seated with back support if your lower back complains.' },
            { ex: 'lateral_raise', sets: 3, reps: '10–12', rest: 45, kg: 10 },
          ],
        },
      ],
    },
  ],
};

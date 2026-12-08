# Workout tracker: Yea

Yea’s ongoing programme: strength for tennis and climbing, with shoulder care and a sensitive lower back in mind. Session A is shoulders, back and core; Session B is push and pull strength.

A static page (no build, no server) for following a personal workout programme, logging sets, and exporting the log so the programme can be adjusted at each check-in.

Hosted on GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.

## Using it

Made for iPhone: open the GitHub Pages link in Safari, then Share → **Add to Home Screen**. It then opens full-screen like an app and works offline in the gym once it has been opened once.

- **Today**: a week calendar at the top (tap *Month* for the full month). Dots show planned gym days, done workouts and tennis or climbing days. Pick a day to see its workout and tap *Start workout*.
- **Workout**: scroll through the exercises and tick ✓ each set (reps fill in from the target if left empty, and a rest timer starts). Tap an exercise for how-to pictures, cues and a video. Skip an exercise with a reason. Rate the session and add notes, then *Save session*. An unfinished session is kept if you close the page.
- **Progress**: consistency, the body map, and the test form (record whenever you check in).
- **History**: past sessions, plus a quick log for tennis and climbing sessions.
- **Share**: *Share…* or *Copy* and paste into the coach chat, or *Save backup file* (which also works as a backup that can be loaded back in).

Data is stored in the browser’s localStorage, per device. Clearing browser data wipes it, so download a backup now and then.

## People and programmes

- `programmes/exercises.js`: shared exercise library (name, cues, easier/harder, weight tips).
- `programmes/<person>.js`: one person’s plan: goals, tests, check-in weeks, phases and sessions.
- Open `index.html?p=<person id>` to pick a person. The last one used is remembered.

The other sport (tennis, climbing…) is set per person under `sport` in their programme file.

To add someone: copy `programmes/yea.js` to `programmes/<name>.js`, change `id`, `name` and the content, then add a `<script>` tag for it in `index.html`.

## Exercise pictures and videos

Pictures come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain), loaded from GitHub. Set `img` on an exercise in `programmes/exercises.js` to one of its folder names.

The *Watch videos* button opens a YouTube search. To play a specific video inside the app instead, add `video: '<YouTube id>'` to that exercise.

## Updating

After changing any file, bump `VERSION` in `sw.js` so installed phones pick up the change.

(function () {
  'use strict';

  const REG = window.PROGRAMMES || {};
  const EX = window.EXERCISES || {};
  const IMG = window.EXERCISE_IMG_BASE || '';
  const SCHEMA = 3;
  const $app = document.getElementById('app');
  const $top = document.getElementById('top');
  const $sheet = document.getElementById('sheet');
  const $timer = document.getElementById('timer');
  const $toast = document.getElementById('toast');

  // ---------- person + storage ----------
  const params = new URLSearchParams(location.search);
  let pid = params.get('p');
  if (!REG[pid]) pid = localStorage.getItem('wc:lastPerson');
  if (!REG[pid]) pid = Object.keys(REG)[0];
  const P = REG[pid];
  if (!P) { $app.innerHTML = '<p class="glass pad">No programme found.</p>'; return; }
  localStorage.setItem('wc:lastPerson', pid);
  document.title = P.name;

  const key = (k) => `wc:${pid}:${k}`;
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(key(k))); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => localStorage.setItem(key(k), JSON.stringify(v));

  let settings = load('settings', {});
  let sessions = load('sessions', []);
  let tests = load('tests', []);
  let climbs = load('climbs', []);
  let draft = load('draft', null);

  // ---------- helpers ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const dow = (s) => (parse(s).getDay() + 6) % 7; // Mon=0
  const monday = (s) => addDays(s, -dow(s));
  const fmt = (s, o) => parse(s).toLocaleDateString(undefined, o || { weekday: 'short', day: 'numeric', month: 'short' });
  const ex = (id) => EX[id] || { name: id, type: 'reps', cues: [] };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const firstNum = (s) => { const m = String(s).match(/\d+/); return m ? m[0] : ''; };
  const restTxt = (r) => (r >= 60 ? `${r / 60} min` : `${r} s`);
  const splitName = (n) => { const [a, b] = n.split('·'); return [a.trim(), (b || '').trim()]; };

  const rawWeek = (s) => settings.startDate ? Math.floor((parse(s) - parse(settings.startDate)) / 86400000 / 7) + 1 : 1;
  const clampWeek = (w) => Math.min(Math.max(w, 1), P.weeks);
  const phaseFor = (w) => P.phases.find((p) => w >= p.weeks[0] && w <= p.weeks[1]) || P.phases[P.phases.length - 1];
  const checkinFor = (w) => P.checkins.find((c) => c.week === w);
  const sessionsOn = (d) => sessions.filter((s) => s.date === d);
  const climbsOn = (d) => climbs.filter((c) => c.date === d);
  const sessionsInWeek = (w) => sessions.filter((s) => s.week === w);

  function plannedFor(d) {
    const w = rawWeek(d);
    if (!settings.startDate || w < 1 || w > P.weeks) return null;
    const days = (settings.gymDays || []).slice().sort();
    const i = days.indexOf(dow(d));
    if (i < 0) return null;
    const ph = phaseFor(w);
    return ph.sessions[i % ph.sessions.length];
  }
  const isClimbDay = (d) => (settings.climbDays || []).includes(dow(d));

  // Other sport the person does alongside the gym (climbing, tennis…). Set per person in P.sport.
  const SP = Object.assign({
    kinds: [{ id: 'climb', name: 'Climbing', icon: '🧗', note: 'Hardest grade, what felt strong or weak…' }],
    tagline: `Your ${P.weeks}-week plan.`,
    daysQ: 'Which days do you usually climb?',
    tip: 'Tip: try not to put a gym day right before a climbing day. You can change this any time under Share → Settings.',
    dayTitle: 'Climbing day 🧗',
    dayNote: 'Have fun on the wall. Log it afterwards so we can see how gym and climbing fit together.',
    mapNote: 'Climbing adds a lot of back, arms and forearms on top of this.',
    log: 'a climb', short: 'climbing', legend: 'climbed',
  }, P.sport || {});
  const kindOf = (c) => SP.kinds.find((k) => k.id === c.kind) || SP.kinds[0];

  function imgs(id, cls) {
    const e = ex(id);
    if (!e.img) return `<div class="ph ${cls || ''}"><span>${esc(e.name[0])}</span></div>`;
    const fr = e.frames || [0, 1];
    return `<div class="demo ${cls || ''} ${fr.length > 1 ? 'anim' : ''}">${fr.map((f) => `<img loading="lazy" alt="" src="${IMG}${encodeURIComponent(e.img)}/${f}.jpg">`).join('')}</div>`;
  }

  // ---------- body map ----------
  const MUSCLES = window.MUSCLES || {};
  const AREA = { shoulders: 'Shoulders', chest: 'Chest', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', quads: 'Quads', lats: 'Lats', upperback: 'Upper back', lowerback: 'Lower back', glutes: 'Glutes', hamstrings: 'Hamstrings', calves: 'Calves' };
  // blocks from the plan (sets = number) or from a log (sets = array; only ticked sets count)
  function loadOf(blocks) {
    const m = {};
    blocks.forEach((b) => {
      const n = Array.isArray(b.sets) ? (b.skipped ? 0 : b.sets.filter((x) => x.done).length) : b.sets;
      if (!n) return;
      Object.entries(MUSCLES[b.ex] || {}).forEach(([k, w]) => { m[k] = (m[k] || 0) + w * n; });
    });
    return m;
  }
  function bodyMap(load, caption) {
    const vals = Object.values(load), max = Math.max(1, ...vals);
    const topKey = Object.keys(load).sort((a, b) => load[b] - load[a])[0];
    const f = (k) => (!load[k] ? 'class="m"' : k === topKey ? 'class="m hi"' : `class="m on" style="--o:${(0.25 + 0.6 * load[k] / max).toFixed(2)}"`);
    const pair = (fn) => fn(-1) + fn(1);
    const fig = (c, back) => {
      let g = `<circle class="b" cx="${c}" cy="14" r="10"/><rect class="b" x="${c - 4}" y="22" width="8" height="9" rx="3"/>`;
      g += pair((d) => `<circle class="b" cx="${c + d * 34}" cy="100" r="4.5"/><ellipse class="b" cx="${c + d * 10}" cy="184" rx="6.5" ry="4"/>`);
      g += pair((d) => `<ellipse ${f('shoulders')} cx="${c + d * 25}" cy="38" rx="8" ry="8"/>`);
      g += pair((d) => `<ellipse ${f(back ? 'triceps' : 'biceps')} cx="${c + d * 28}" cy="58" rx="5.5" ry="12"/>`);
      g += pair((d) => `<ellipse ${f('forearms')} cx="${c + d * 32}" cy="82" rx="4.8" ry="12"/>`);
      if (!back) {
        g += pair((d) => `<rect ${f('chest')} x="${d < 0 ? c - 17 : c + 1}" y="32" width="16" height="19" rx="6"/>`);
        g += `<rect ${f('abs')} x="${c - 8.5}" y="54" width="17" height="32" rx="5"/>`;
        g += pair((d) => `<rect ${f('obliques')} x="${d < 0 ? c - 16 : c + 10}" y="56" width="6" height="27" rx="3"/>`);
        g += pair((d) => `<rect ${f('quads')} x="${d < 0 ? c - 17 : c + 3}" y="91" width="14" height="47" rx="7"/>`);
        g += pair((d) => `<ellipse ${f('calves')} cx="${c + d * 10}" cy="161" rx="5" ry="16"/>`);
      } else {
        g += `<path ${f('upperback')} d="M${c - 15} 30L${c + 15} 30L${c + 9} 56L${c - 9} 56Z"/>`;
        g += pair((d) => `<path ${f('lats')} d="M${c + d * 17} 45L${c + d * 10.5} 58L${c + d * 9.5} 80L${c + d * 18} 68Z"/>`);
        g += `<rect ${f('lowerback')} x="${c - 8}" y="60" width="16" height="24" rx="4"/>`;
        g += pair((d) => `<ellipse ${f('glutes')} cx="${c + d * 8.5}" cy="97" rx="9" ry="10"/>`);
        g += pair((d) => `<rect ${f('hamstrings')} x="${d < 0 ? c - 17 : c + 3}" y="109" width="14" height="31" rx="7"/>`);
        g += pair((d) => `<ellipse ${f('calves')} cx="${c + d * 10}" cy="161" rx="6" ry="16"/>`);
      }
      return g;
    };
    const top = Object.entries(load).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => AREA[k]);
    return `<div class="bodymap"><svg viewBox="0 0 220 200" role="img" aria-label="Areas worked: ${esc(top.join(', ') || 'none')}">${fig(55, false)}${fig(165, true)}<text x="55" y="198">Front</text><text x="165" y="198">Back</text></svg>
      ${top.length ? `<div class="areas">${top.map((t, i) => `<span class="pill ${i === 0 ? 'hi' : ''}">${esc(t)}</span>`).join('')}</div>` : ''}${caption ? `<p class="muted small center">${esc(caption)}</p>` : ''}</div>`;
  }

  // Body map for a week: what was logged, or what the plan will work if nothing is logged yet.
  function weekMap(wk) {
    const logged = sessionsInWeek(wk);
    if (logged.length) return bodyMap(loadOf(logged.flatMap((s) => s.blocks)), `Worked this week (${logged.length} workout${logged.length > 1 ? 's' : ''}). Darker = more sets.`);
    return bodyMap(loadOf(phaseFor(wk).sessions.flatMap((s) => s.blocks)), 'What this week’s plan works. Fills in as you log workouts.');
  }

  // ---------- reviews ----------
  const FEEL = [['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']];
  const feelLabel = (v) => (FEEL.find((f) => f[0] === v) || [, ''])[1];
  const feelDot = (v) => (v ? `<i class="fd ${v}" title="${esc(feelLabel(v))}"></i>` : '');
  function exerciseFeedback() {
    const out = {};
    sessions.forEach((s) => s.blocks.forEach((b) => {
      if (!b.feel) return;
      const o = out[b.ex] = out[b.ex] || { easy: 0, right: 0, hard: 0, recent: [] };
      o[b.feel]++; o.recent.push(b.feel);
    }));
    Object.values(out).forEach((o) => { o.recent = o.recent.slice(-3); });
    return out;
  }

  // ---------- state ----------
  const AREAS = [['today', 'Today'], ['progress', 'Progress'], ['library', 'Exercises'], ['history', 'History'], ['share', 'Share']];
  const AREA_TITLE = { progress: 'How it’s going', library: 'How to do each move', history: 'Everything you’ve logged', share: 'Share & settings' };
  let area = 'today';
  let sel = today();
  let monthOpen = false;
  let inSession = !!draft;

  // ---------- toast / sheet ----------
  function toast(msg) {
    $toast.textContent = msg; $toast.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => $toast.classList.remove('show'), 2400);
  }
  let sheetActions = [];
  function openSheet(html, acts) {
    sheetActions = acts || [];
    $sheet.querySelector('.sheet-body').innerHTML = html;
    $sheet.querySelector('.sheet-panel').scrollTop = 0;
    $sheet.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => $sheet.classList.add('open')));
    document.body.classList.add('noscroll');
  }
  function closeSheet() {
    $sheet.classList.remove('open');
    document.body.classList.remove('noscroll');
    clearTimeout(closeSheet.t);
    closeSheet.t = setTimeout(() => { if (!$sheet.classList.contains('open')) { $sheet.hidden = true; $sheet.querySelector('.sheet-body').innerHTML = ''; } }, 300);
  }
  function confirmSheet(title, text, label, fn, danger) {
    openSheet(`<h3>${esc(title)}</h3>${text ? `<p class="muted">${esc(text)}</p>` : ''}
      <button class="btn block ${danger ? 'danger' : 'primary'}" data-sheet="0">${esc(label)}</button>
      <button class="btn block ghost" data-act="closeSheet">Cancel</button>`, [fn]);
  }
  $sheet.addEventListener('click', (e) => {
    if (e.target.classList.contains('sheet-scrim')) return closeSheet();
    const a = e.target.closest('[data-sheet]');
    if (a) { e.stopPropagation(); const fn = sheetActions[+a.dataset.sheet]; if (fn) fn(a); closeSheet(); }
  });

  // ---------- rest timer ----------
  let tEnd = 0, tTotal = 0, tInt = null;
  function startTimer(sec) {
    if (!sec) return;
    tEnd = Date.now() + sec * 1000; tTotal = sec;
    $timer.classList.remove('done'); $timer.classList.add('show');
    clearInterval(tInt); tick(); tInt = setInterval(tick, 250);
  }
  function tick() {
    const left = Math.max(0, Math.ceil((tEnd - Date.now()) / 1000));
    $timer.querySelector('.t-time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $timer.querySelector('.t-ring').style.setProperty('--p', `${(left / tTotal) * 100}`);
    if (left <= 0) {
      clearInterval(tInt); $timer.classList.add('done');
      $timer.querySelector('.t-label').textContent = 'Next set';
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      setTimeout(stopTimer, 3500);
    } else $timer.querySelector('.t-label').textContent = 'Rest';
  }
  function stopTimer() { clearInterval(tInt); $timer.classList.remove('show'); }
  $timer.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t === 'add') { tEnd += 15000; tTotal += 15; tick(); } else stopTimer();
  });

  // ---------- top bar + calendar ----------
  function renderTop() {
    if (inSession) {
      const d = draft, [n1, n2] = splitName(d.sessionName);
      $top.innerHTML = `<div class="bar-row">
        <button class="icon-btn" data-act="leaveSession" aria-label="Back">‹</button>
        <div class="bar-title"><b>${esc(n1)}</b><small>${esc(n2)} · ${esc(fmt(d.date))}</small></div>
        <span class="count" id="setCount"></span></div>
        <div class="progress"><i id="progBar"></i></div>`;
      updateProgress();
      return;
    }
    const w = rawWeek(sel);
    const ph = settings.startDate && w >= 1 && w <= P.weeks ? phaseFor(w) : null;
    const wkTxt = P.ongoing ? `Week ${w} · ${esc(P.title)}` : ph ? `Week ${w} of ${P.weeks} · ${esc(splitName(ph.name)[1] || ph.name)}` : '';
    const ready = settings.startDate && !settings.editing;
    $top.innerHTML = `<div class="bar-row nav-row">
      <a class="brand" href="#today"><b>${esc(P.name)}</b><small>${ph ? wkTxt : esc(P.title)}</small></a>
      ${ready ? `<nav class="links" aria-label="Sections">${AREAS.map(([id, l]) => `<a href="#${id}" data-area="${id}" class="${id === area ? 'on' : ''}">${l}</a>`).join('')}</nav>` : ''}</div>`;
  }

  function dayCell(d, small) {
    const done = sessionsOn(d).length, cl = climbsOn(d).length, plan = plannedFor(d);
    const cls = ['day', d === sel ? 'sel' : '', d === today() ? 'today' : '', small && parse(d).getMonth() !== parse(sel).getMonth() ? 'out' : ''].join(' ');
    const dots = `${done ? '<i class="dot gym"></i>' : plan ? '<i class="dot plan"></i>' : ''}${cl ? '<i class="dot climb"></i>' : ''}`;
    return `<button class="${cls}" data-act="pick" data-d="${d}">${small ? '' : `<small>${DAYS[dow(d)][0]}</small>`}<b>${parse(d).getDate()}</b><span class="dots">${dots}</span></button>`;
  }
  function weekStrip() {
    const m = monday(sel);
    let h = `<div class="cal"><button class="icon-btn sm" data-act="shift" data-n="-7" aria-label="Previous week">‹</button><div class="strip">`;
    for (let i = 0; i < 7; i++) h += dayCell(addDays(m, i));
    return h + `</div><button class="icon-btn sm" data-act="shift" data-n="7" aria-label="Next week">›</button></div>`;
  }
  function monthGrid() {
    const first = parse(sel); first.setDate(1);
    const start = monday(iso(first));
    let h = `<div class="month"><div class="mhead"><button class="icon-btn sm" data-act="shiftM" data-n="-1">‹</button>
      <span>${esc(fmt(iso(first), { month: 'long', year: 'numeric' }))}</span><button class="icon-btn sm" data-act="shiftM" data-n="1">›</button></div>
      <div class="mgrid">${DAYS.map((x) => `<small>${x[0]}</small>`).join('')}`;
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      if (i % 7 === 0 && i >= 28 && parse(d).getMonth() !== first.getMonth()) break;
      h += dayCell(d, true);
    }
    return h + `</div><p class="legend"><span><i class="dot gym"></i>gym done</span><span><i class="dot plan"></i>planned</span><span><i class="dot climb"></i>${esc(SP.legend)}</span></p></div>`;
  }

  // ---------- views ----------
  function todayHead() {
    return `<div class="area-head"><div><span class="eyebrow">Today</span><h2>${esc(fmt(sel, { month: 'long', year: 'numeric' }))}</h2></div>
      <button class="chip" data-act="month">${monthOpen ? 'Week' : 'Month'}</button></div>
      <div class="glass calcard">${monthOpen ? monthGrid() : weekStrip()}</div>`;
  }
  function render() {
    document.body.classList.toggle('in-session', inSession);
    renderTop();
    if (inSession) { $app.innerHTML = viewSession(); return; }
    if (!settings.startDate || settings.editing) { $app.innerHTML = viewSetup(); return; }
    const views = { today: viewToday, progress: viewProgress, library: viewLibrary, history: viewHistory, share: viewShare };
    $app.innerHTML = AREAS.map(([id, l]) => `<section class="area" id="${id}">${id === 'today' ? todayHead() : `<div class="area-head"><div><span class="eyebrow">${l}</span><h2>${esc(AREA_TITLE[id])}</h2></div></div>`}${views[id]()}</section>`).join('');
    watchAreas();
  }

  // Highlight the section link for the area in view.
  let areaObs = null;
  function setArea(id) {
    if (id === area && $top.querySelector('.links .on')) return;
    area = id;
    $top.querySelectorAll('.links a').forEach((a) => a.classList.toggle('on', a.dataset.area === id));
    const on = $top.querySelector('.links a.on'), links = $top.querySelector('.links');
    if (on && links && links.scrollWidth > links.clientWidth) links.scrollTo({ left: on.offsetLeft - 16, behavior: 'smooth' });
  }
  function watchAreas() {
    if (areaObs) areaObs.disconnect();
    if (!('IntersectionObserver' in window)) return;
    areaObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setArea(e.target.id); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    document.querySelectorAll('.area').forEach((el) => areaObs.observe(el));
  }

  function viewSetup() {
    const gd = settings.gymDays || [0, 3], cd = settings.climbDays || [];
    return `<section class="glass pad hero">
      <h1>Hi ${esc(P.name)} 👋</h1>
      <p>${esc(SP.tagline)} Three quick questions and you’re set.</p>
      <label class="field"><span>When do you start?</span><input type="date" id="sStart" value="${esc(settings.startDate || monday(today()))}"></label>
      <div class="field"><span>Which days will you go to the gym? <small class="muted">(1 or 2)</small></span>
        <div class="daypick" id="sGym">${DAYS.map((d, i) => `<button class="${gd.includes(i) ? 'on' : ''}" data-act="toggleDay" data-i="${i}">${d[0]}<small>${d}</small></button>`).join('')}</div></div>
      <div class="field"><span>${esc(SP.daysQ)}</span>
        <div class="daypick climb" id="sClimb">${DAYS.map((d, i) => `<button class="${cd.includes(i) ? 'on' : ''}" data-act="toggleDay" data-i="${i}">${d[0]}<small>${d}</small></button>`).join('')}</div></div>
      <p class="muted small">${esc(SP.tip)}</p>
      <button class="btn primary block lg" data-act="saveSetup">Start my plan</button></section>`;
  }

  const sessionPreview = (s) => `<ul class="mini">${s.blocks.map((b) => `<li data-act="how" data-ex="${b.ex}">${imgs(b.ex, 'xs')}<span>${esc(ex(b.ex).name)}</span><small>${b.sets} × ${esc(b.reps)}</small></li>`).join('')}</ul>`;

  function viewToday() {
    if (!settings.startDate || settings.editing) return viewSetup();
    const d = sel, w = rawWeek(d);
    let h = '';
    if (w < 1) return `<section class="glass pad"><h2>Not started yet</h2><p class="muted">Your plan starts on ${esc(fmt(settings.startDate))}.</p></section>`;
    if (w > P.weeks) h += `<section class="glass pad hl"><h2>Plan complete 🎉</h2><p class="muted">You finished all ${P.weeks} weeks. Do the final test if you haven’t, then share your data so we can build the next block.</p></section>`;
    const wk = clampWeek(w), ph = phaseFor(wk), ci = checkinFor(wk);
    const done = sessionsOn(d), plan = plannedFor(d), cl = climbsOn(d);
    const dayLabel = d === today() ? 'Today' : fmt(d);
    h += `<button class="btn primary block lg record-btn" data-act="recordSheet">＋ Record a session</button>`;

    if (ci && !tests.some((t) => t.week === wk)) {
      h += `<section class="glass pad checkin"><div class="row"><div><small class="eyebrow">Week ${wk} check-in</small><h3>📋 ${esc(ci.title)}</h3></div>
        <button class="btn primary sm" data-act="testSheet">Record</button></div><p class="muted small">${esc(ci.note)}</p></section>`;
    }
    if (draft) {
      h += `<section class="glass pad hl"><div class="row"><div><small class="eyebrow">In progress</small><h3>${esc(draft.sessionName)}</h3></div>
        <button class="btn primary sm" data-act="resume">Resume</button></div></section>`;
    }
    done.forEach((s) => {
      const nDone = s.blocks.filter((b) => !b.skipped && b.sets.some((x) => x.done)).length;
      h += `<section class="glass pad done-card"><small class="eyebrow">✓ ${esc(dayLabel)} · done</small><h3>${esc(s.sessionName)}</h3>
        <p class="muted small">${nDone}/${s.blocks.length} exercises${s.minutes ? ` · ${s.minutes} min` : ''}${s.rpe ? ` · effort ${s.rpe}/10` : ''}${s.review ? ` · ${esc(feelLabel(s.review).toLowerCase())}` : ''}</p></section>`;
    });
    cl.forEach((c) => { const k = kindOf(c); h += `<section class="glass pad climb-card"><small class="eyebrow">${k.icon} ${esc(dayLabel)} · ${esc(k.name.toLowerCase())}</small><p>${esc(c.feel || k.name)}${c.note ? ' · ' + esc(c.note) : ''}</p></section>`; });

    const ses = plan && !done.some((s) => s.session === plan.id) ? plan : null;
    if (ses) {
      const [n1, n2] = splitName(ses.name);
      h += `<section class="glass session-hero">
        <div class="pad"><small class="eyebrow">${esc(dayLabel)} · about ${ses.minutes} min</small>
        <h2>${esc(n1)}<span>${esc(n2)}</span></h2>
        <p class="muted small">${P.warmup.duration} min warm-up + ${ses.blocks.length} exercises</p></div>
        <div class="pad mapwrap">${bodyMap(loadOf(ses.blocks))}</div>
        ${sessionPreview(ses)}
        <div class="pad"><button class="btn primary block lg" data-act="start" data-s="${ses.id}">${draft && draft.session === ses.id && draft.date === d ? 'Resume workout' : 'Start workout'}</button></div></section>`;
    } else if (!done.length && !cl.length) {
      const climbDay = isClimbDay(d);
      h += `<section class="glass pad"><small class="eyebrow">${esc(dayLabel)}</small>
        <h2>${climbDay ? esc(SP.dayTitle) : 'Rest day'}</h2>
        <p class="muted small">${climbDay ? esc(SP.dayNote) : 'Recovery is when you get stronger. A walk or an easy stretch is great. Want to train anyway? Pick a session below.'}</p>
        <button class="btn block" data-act="climbSheet">Log ${esc(SP.log)}</button></section>`;
    }

    const inWeek = sessionsInWeek(wk);
    h += `<section class="glass pad"><div class="row"><h3>Week ${wk}</h3><span class="pill">${inWeek.length} of ${P.sessionsPerWeek.target} workouts</span></div>
      <p class="muted small">${esc(ph.focus)}</p>
      ${weekMap(wk)}
      <div class="choices">${ph.sessions.map((s) => {
        const did = inWeek.some((x) => x.session === s.id), [n1, n2] = splitName(s.name);
        return `<button class="choice ${did ? 'did' : ''}" data-act="previewSession" data-s="${s.id}">
          <b>${did ? '✓ ' : ''}${esc(n1)}</b><small>${esc(n2)}</small><small>${s.minutes} min${s.priority ? ' · priority' : ''}</small></button>`;
      }).join('')}</div></section>`;
    return h;
  }

  // ---------- session ----------
  function lastBlock(exId) {
    for (let i = sessions.length - 1; i >= 0; i--) {
      const b = sessions[i].blocks.find((x) => x.ex === exId && !x.skipped && x.sets.some((s) => s.done));
      if (b) return b;
    }
    return null;
  }
  const setsTxt = (b) => b.sets.filter((s) => s.done).map((s) => (s.kg ? `${s.v || '?'}×${s.kg}kg` : s.v || '✓')).join(' · ');

  function newDraft(sid, d) {
    const wk = clampWeek(rawWeek(d));
    const ph = phaseFor(wk), s = ph.sessions.find((x) => x.id === sid);
    return {
      id: uid(), session: sid, sessionName: s.name, week: wk, phase: ph.id, date: d, startedAt: Date.now(), warmup: false,
      blocks: s.blocks.map((b) => {
        const last = lastBlock(b.ex);
        return {
          ex: b.ex, target: `${b.sets} × ${b.reps}`, reps: b.reps, rest: b.rest, note: b.note || '',
          sets: Array.from({ length: b.sets }, (_, j) => ({ v: '', kg: last && last.sets[j] && last.sets[j].kg ? last.sets[j].kg : b.kg != null ? String(b.kg) : '', done: false })),
          skipped: false, reason: '', comment: '',
        };
      }),
      rpe: '', notes: '',
    };
  }

  const tickSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function blockHtml(b, i) {
    const e = ex(b.ex), unit = e.type === 'time' ? 'sec' : 'reps', last = lastBlock(b.ex);
    const complete = !b.skipped && b.sets.every((s) => s.done);
    return `<section class="glass excard ${b.skipped ? 'skipped' : ''} ${complete ? 'complete' : ''}" id="blk${i}">
      <div class="exhead" data-act="how" data-ex="${b.ex}">
        ${imgs(b.ex, 'sm')}
        <div class="exmeta"><small class="eyebrow">${i + 1} of ${draft.blocks.length}${complete ? ' · done' : ''}</small><h3>${esc(e.name)}</h3>
        <p class="tgt">${esc(b.target)}<span> · rest ${restTxt(b.rest)}</span></p></div>
        <span class="play" aria-label="How to">▶</span></div>
      ${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}
      ${last ? `<p class="muted small last">Last time: ${esc(setsTxt(last))}${last.feel ? ` · ${esc(feelLabel(last.feel).toLowerCase())}` : ''}</p>` : ''}
      ${b.skipped ? `<div class="skipmsg"><span>Skipped · ${esc(b.reason)}</span><button class="chip" data-act="unskip" data-i="${i}">Undo</button></div>` : `
      <div class="sets">
        <div class="set head"><span>Set</span><span>${unit}</span><span>${e.weighted ? 'kg' : ''}</span><span></span></div>
        ${b.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}">
          <span class="sn">${j + 1}</span>
          <input inputmode="decimal" enterkeyhint="done" placeholder="${esc(firstNum(b.reps) || 'max')}" data-b="${i}" data-s="${j}" data-k="v" value="${esc(s.v)}" aria-label="Set ${j + 1} ${unit}">
          ${e.weighted ? `<input inputmode="decimal" enterkeyhint="done" placeholder="kg" data-b="${i}" data-s="${j}" data-k="kg" value="${esc(s.kg)}" aria-label="Set ${j + 1} kg">` : '<span></span>'}
          <button class="tick ${s.done ? 'on' : ''}" data-act="tick" data-b="${i}" data-s="${j}" aria-label="Set ${j + 1} done">${tickSvg}</button>
        </div>`).join('')}
      </div>
      <div class="exfoot">
        <button class="chip" data-act="how" data-ex="${b.ex}">▶ How to</button>
        <button class="chip" data-act="addset" data-i="${i}">+ Set</button>
        <button class="chip warn" data-act="skip" data-i="${i}">Skip</button>
      </div>
      <div class="feel"><span>How did it feel?</span><div class="seg sm">${FEEL.map(([v, l]) => `<button class="${b.feel === v ? 'on ' + v : ''}" data-act="feel" data-b="${i}" data-v="${v}">${l}</button>`).join('')}</div></div>`}
      <input class="comment" placeholder="Add a note…" data-b="${i}" data-k="comment" value="${esc(b.comment)}">
    </section>`;
  }

  function viewSession() {
    const d = draft;
    let h = `<section class="glass excard warm ${d.warmup ? 'complete' : ''}">
      <div class="row"><div><small class="eyebrow">Start here · ${P.warmup.duration} min</small><h3>Warm-up</h3></div>
      <button class="tick ${d.warmup ? 'on' : ''}" data-act="warm" aria-label="Warm-up done">${tickSvg}</button></div>
      ${P.warmup.items.length ? '' : '<p class="muted small">Do your own warm-up, then tick it off.</p>'}<ul class="mini">${P.warmup.items.map((w) => `<li data-act="how" data-ex="${w.ex}">${imgs(w.ex, 'xs')}<span>${esc(ex(w.ex).name)}</span><small>${esc(w.reps)}</small></li>`).join('')}</ul></section>`;
    h += d.blocks.map(blockHtml).join('');
    h += `<section class="glass pad finish" id="finish"><h3>Finish</h3>
      <div class="field"><span>Overall, the workout was…</span><div class="seg">${FEEL.map(([v, l]) => `<button class="${d.review === v ? 'on ' + v : ''}" data-act="review" data-v="${v}">${l}</button>`).join('')}</div></div>
      ${bodyMap(loadOf(d.blocks), 'What you’ve worked so far')}
      <div class="field"><span>How hard was it overall? <b id="rpev">${d.rpe || 6}</b>/10</span>
        <input type="range" min="1" max="10" step="1" data-f="rpe" value="${d.rpe || 6}">
        <div class="scale"><small>Easy</small><small>Solid work</small><small>All out</small></div></div>
      <label class="field"><span>Notes</span><textarea data-f="notes" rows="3" placeholder="How did it feel? Anything sore?">${esc(d.notes)}</textarea></label>
      <label class="field"><span>Date</span><input type="date" data-f="date" value="${esc(d.date)}"></label>
      <button class="btn primary block lg" data-act="finish">Save workout</button>
      <button class="btn ghost block danger" data-act="discard">Discard</button></section>`;
    return h;
  }

  function updateProgress() {
    if (!draft) return;
    const total = draft.blocks.reduce((n, b) => n + (b.skipped ? 0 : b.sets.length), 0);
    const done = draft.blocks.reduce((n, b) => n + (b.skipped ? 0 : b.sets.filter((s) => s.done).length), 0);
    const c = document.getElementById('setCount'), p = document.getElementById('progBar');
    if (c) c.textContent = `${done}/${total} sets`;
    if (p) p.style.width = `${total ? (done / total) * 100 : 0}%`;
    const fm = document.querySelector('#finish .bodymap');
    if (fm) fm.outerHTML = bodyMap(loadOf(draft.blocks), 'What you’ve worked so far');
  }
  function rerenderBlock(i) {
    const el = document.getElementById('blk' + i);
    if (el) el.outerHTML = blockHtml(draft.blocks[i], i);
    updateProgress();
  }

  // ---------- exercise how-to sheet ----------
  function howSheet(id) {
    const e = ex(id);
    const media = e.video
      ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(e.video)}?playsinline=1&rel=0" title="${esc(e.name)} video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`
      : imgs(id, 'lg');
    openSheet(`${media}
      ${e.imgNote && !e.video ? `<p class="muted small center">${esc(e.imgNote)}</p>` : ''}
      <h2>${esc(e.name)}</h2>
      ${e.why ? `<p class="why">${esc(e.why)}</p>` : ''}
      <ol class="cues">${(e.cues || []).map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
      ${e.weightTip ? `<p class="tip"><b>Weight</b>${esc(e.weightTip)}</p>` : ''}
      ${e.easier ? `<p class="tip"><b>Too hard?</b>${esc(e.easier)}</p>` : ''}
      ${e.harder ? `<p class="tip"><b>Too easy?</b>${esc(e.harder)}</p>` : ''}
      ${e.video ? '' : `<a class="btn block" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' exercise how to')}">▶ Watch videos on YouTube</a>`}
      <button class="btn block ghost" data-act="closeSheet">Done</button>`);
  }

  // ---------- progress ----------
  function best(id) {
    let b = null;
    tests.forEach((t) => { const v = t.results[id]; if (v !== '' && v != null && !isNaN(v) && (b == null || +v > b)) b = +v; });
    return b;
  }
  function adherence() {
    if (!settings.startDate) return null;
    const full = Math.min(rawWeek(today()) - 1, P.weeks);
    if (full <= 0) return null;
    let ok = 0;
    for (let w = 1; w <= full; w++) if (sessionsInWeek(w).length >= P.sessionsPerWeek.min) ok++;
    return Math.round((ok / full) * 100);
  }
  const ring = (pct, label, sub) => `<div class="ring" style="--p:${Math.max(0, Math.min(100, pct))}"><span>${label}<small>${sub || ''}</small></span></div>`;

  function viewProgress() {
    const prim = P.goals.find((g) => g.primary);
    const pb = prim ? best(prim.test) : null;
    let h = !prim ? '' : `<section class="glass pad hero-goal">
      ${ring(pb == null ? 0 : (pb / prim.target) * 100, pb == null ? '–' : pb, 'of ' + prim.target)}
      <div><small class="eyebrow">Main goal${prim.byWeek ? ` · by week ${prim.byWeek}` : ''}</small><h2>${esc(prim.text)}</h2>
      <p class="muted small">${pb == null ? 'Record your baseline in week 1.' : pb >= prim.target ? 'You did it! 🎉' : 'Keep going: the negatives are doing the work.'}</p></div></section>`;
    h += `<section class="glass pad"><h3>${prim ? 'Milestones' : 'Goals'}</h3><ul class="goals">`;
    P.goals.filter((g) => !g.primary).forEach((g) => {
      const cur = g.adherence ? adherence() : best(g.test);
      const unit = g.adherence ? '%' : (P.tests.find((t) => t.id === g.test) || {}).unit || '';
      const pct = cur == null ? 0 : Math.min(100, (cur / g.target) * 100);
      const ok = cur != null && cur >= g.target;
      const u = (v) => (unit === '%' ? `${v}%` : `${v} ${unit}`);
      h += `<li class="${ok ? 'ok' : ''}"><div class="row"><span>${ok ? '✓ ' : ''}${esc(g.text)}</span><small class="muted">${g.byWeek ? 'wk ' + g.byWeek : ''}</small></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <small class="muted">${cur == null ? (g.adherence ? 'Counts after your first full week' : 'Not tested yet') : `${u(cur)} of ${u(g.target)}`}</small></li>`;
    });
    h += `</ul></section>`;
    const cw = clampWeek(rawWeek(today())), wkSessions = sessionsInWeek(cw);
    h += `<section class="glass pad"><div class="row"><h3>This week’s body map</h3><span class="pill">${wkSessions.length} workout${wkSessions.length === 1 ? '' : 's'}</span></div>
      ${weekMap(cw)}<p class="muted small center">${esc(SP.mapNote)}</p></section>`;
    const fb = exerciseFeedback();
    if (Object.keys(fb).length) {
      h += `<section class="glass pad"><h3>What’s working</h3><p class="muted small">From your “how did it feel” answers, last 3 times.</p><ul class="detail fb">${Object.entries(fb).map(([id, o]) => {
        const r = o.recent, l2 = r.slice(-2);
        const hint = l2.length === 2 && l2.every((x) => x === 'easy') ? 'Ready to go up' : l2.length === 2 && l2.every((x) => x === 'hard') ? 'Hold here or ease off' : '';
        return `<li><span>${esc(ex(id).name)}</span><small>${r.map(feelDot).join('')}${hint ? ` <b>${hint}</b>` : ''}</small></li>`;
      }).join('')}</ul></section>`;
    }
    h += `<section class="glass pad"><div class="row"><h3>Check-ins</h3><button class="btn primary sm" data-act="testSheet">Record</button></div>
      ${P.checkins.length ? '' : '<p class="muted small">Record your tests whenever you like, then share your log from the Share tab.</p>'}<ul class="timeline">${P.checkins.map((c) => `<li class="${tests.some((t) => t.week === c.week) ? 'ok' : ''}"><b>Week ${c.week} · ${esc(c.title)}</b><small class="muted">${esc(c.note)}</small></li>`).join('')}</ul></section>`;
    if (tests.length) {
      h += `<section class="glass pad"><h3>Results</h3><div class="scroll"><table><tr><th></th>${tests.map((t) => `<th>Wk ${t.week}</th>`).join('')}</tr>
        ${P.tests.map((pt) => `<tr><td>${esc(pt.name)} <small class="muted">${pt.unit}</small></td>${tests.map((t) => `<td>${t.results[pt.id] != null ? esc(t.results[pt.id]) : '–'}</td>`).join('')}</tr>`).join('')}
        </table></div></section>`;
    }
    return h;
  }

  function testSheet() {
    const wk = clampWeek(rawWeek(today()));
    openSheet(`<h2>Check-in results</h2>
      <p class="muted small">After your warm-up, at the start of Session A. Rest 2–3 min between tests. Leave blank anything you skip.</p>
      <div class="row2"><label class="field"><span>Date</span><input type="date" id="tDate" value="${today()}"></label>
      <label class="field"><span>Week</span><input type="number" inputmode="numeric" id="tWeek" min="1" max="${P.weeks}" value="${wk}"></label></div>
      ${P.tests.map((t) => `<label class="testrow"><span><b>${esc(t.name)}</b><small class="muted">${esc(t.how)}</small></span>
        <input inputmode="decimal" data-test="${t.id}" placeholder="${t.unit}"></label>`).join('')}
      <h3>How’s it going? <small class="muted">1 = poor · 5 = great</small></h3>
      ${P.feelQuestions.map((q) => `<div class="testrow col"><span>${esc(q.text)}</span><div class="seg" data-feel="${q.id}">${[1, 2, 3, 4, 5].map((n) => `<button data-act="seg" data-v="${n}">${n}</button>`).join('')}</div></div>`).join('')}
      <label class="field"><span>Anything else?</span><textarea id="tNotes" rows="2" placeholder="Wins, struggles, what you’d change"></textarea></label>
      <button class="btn primary block lg" data-sheet="0">Save results</button>
      <button class="btn ghost block" data-act="closeSheet">Cancel</button>`, [saveTests]);
  }
  function saveTests() {
    const results = {}, feel = {};
    $sheet.querySelectorAll('[data-test]').forEach((i) => { if (i.value !== '') results[i.dataset.test] = Number(i.value); });
    $sheet.querySelectorAll('[data-feel]').forEach((s) => { const on = s.querySelector('.on'); if (on) feel[s.dataset.feel] = Number(on.dataset.v); });
    if (!Object.keys(results).length && !Object.keys(feel).length) return toast('Nothing entered');
    tests.push({ id: uid(), date: $sheet.querySelector('#tDate').value || today(), week: clampWeek(Number($sheet.querySelector('#tWeek').value) || 1), results, feel, notes: $sheet.querySelector('#tNotes').value });
    tests.sort((a, b) => (a.date < b.date ? -1 : 1)); save('tests', tests);
    render(); toast('Saved. Share it with your coach!');
  }

  // ---------- library ----------
  function viewLibrary() {
    const used = [];
    P.phases.forEach((p) => p.sessions.forEach((s) => s.blocks.forEach((b) => { if (!used.includes(b.ex)) used.push(b.ex); })));
    return `<div class="libgrid">${used.map((id) => `<button class="glass libcard" data-act="how" data-ex="${id}">${imgs(id, 'md')}<b>${esc(ex(id).name)}</b></button>`).join('')}</div>
      <p class="muted small center credit">Pictures from <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">free-exercise-db</a> (public domain).</p>`;
  }

  // ---------- history ----------
  function viewHistory() {
    const items = [...sessions.map((s) => ({ t: 'gym', d: s.date, s })), ...climbs.map((c) => ({ t: 'climb', d: c.date, c }))].sort((a, b) => (a.d < b.d ? 1 : -1));
    let h = `<button class="btn block glassbtn" data-act="climbSheet">${SP.kinds.map((k) => k.icon).join('')} Log ${esc(SP.log)}</button>`;
    if (!items.length) return h + `<section class="glass pad muted center">Nothing logged yet.</section>`;
    items.forEach((it) => {
      if (it.t === 'gym') {
        const s = it.s, nd = s.blocks.filter((b) => !b.skipped && b.sets.some((x) => x.done)).length, sk = s.blocks.filter((b) => b.skipped).length;
        h += `<section class="glass pad hist"><div class="row"><div><small class="eyebrow">${esc(fmt(s.date))} · week ${s.week}</small><h3>${esc(s.sessionName)}</h3></div>
          <button class="icon-btn sm" data-act="delSession" data-id="${s.id}" aria-label="Delete">✕</button></div>
          <p class="muted small">${s.review ? `<span class="pill ${s.review}">${esc(feelLabel(s.review))}</span> ` : ''}${nd}/${s.blocks.length} exercises${sk ? ` · ${sk} skipped` : ''}${s.rpe ? ` · effort ${s.rpe}/10` : ''}${s.minutes ? ` · ${s.minutes} min` : ''}</p>
          <details><summary>Details</summary>${bodyMap(loadOf(s.blocks))}<ul class="detail">${s.blocks.map((b) => `<li><span>${feelDot(b.feel)}${esc(ex(b.ex).name)}</span><small>${b.skipped ? `skipped · ${esc(b.reason)}` : esc(setsTxt(b) || 'not done')}${b.feel ? ` · ${esc(feelLabel(b.feel).toLowerCase())}` : ''}</small></li>`).join('')}</ul>
          ${s.notes ? `<p class="small">“${esc(s.notes)}”</p>` : ''}</details></section>`;
      } else {
        const c = it.c, k = kindOf(c);
        h += `<section class="glass pad hist climb-card"><div class="row"><div><small class="eyebrow">${esc(fmt(c.date))}</small><h3>${k.icon} ${esc(k.name)}</h3></div>
          <button class="icon-btn sm" data-act="delClimb" data-id="${c.id}" aria-label="Delete">✕</button></div>
          ${c.feel || c.note ? `<p class="muted small">${esc(c.feel || '')}${c.feel && c.note ? ' · ' : ''}${esc(c.note || '')}</p>` : ''}</section>`;
      }
    });
    return h;
  }
  function climbSheet() {
    openSheet(`<h2>Log ${esc(SP.log)} ${SP.kinds.map((k) => k.icon).join('')}</h2>
      ${SP.kinds.length > 1 ? `<div class="field"><span>What did you do?</span><div class="seg" id="cKind">${SP.kinds.map((k, i) => `<button data-act="seg" data-v="${k.id}" class="${i ? '' : 'on'}">${k.icon} ${esc(k.name)}</button>`).join('')}</div></div>` : ''}
      <label class="field"><span>Date</span><input type="date" id="cDate" value="${esc(sel <= today() ? sel : today())}"></label>
      <div class="field"><span>How did it feel?</span><div class="seg" id="cFeel">${['Great', 'Good', 'OK', 'Tired', 'Sore'].map((f) => `<button data-act="seg" data-v="${f}">${f}</button>`).join('')}</div></div>
      <label class="field"><span>Note</span><input id="cNote" placeholder="${esc(SP.kinds.length > 1 ? SP.note || 'How it went, anything sore…' : SP.kinds[0].note || '')}"></label>
      <button class="btn primary block lg" data-sheet="0">Save</button>
      <button class="btn ghost block" data-act="closeSheet">Cancel</button>`, [() => {
      const on = $sheet.querySelector('#cFeel .on'), kd = $sheet.querySelector('#cKind .on');
      const kind = kd ? kd.dataset.v : SP.kinds[0].id;
      climbs.push({ id: uid(), date: $sheet.querySelector('#cDate').value || today(), kind, feel: on ? on.dataset.v : '', note: $sheet.querySelector('#cNote').value });
      climbs.sort((a, b) => (a.date < b.date ? -1 : 1)); save('climbs', climbs); render(); toast(`${kindOf({ kind }).name} logged`);
    }]);
  }

  // ---------- share / export ----------
  function buildExport() {
    const skips = {};
    sessions.forEach((s) => s.blocks.forEach((b) => { if (b.skipped) (skips[b.ex] = skips[b.ex] || []).push(b.reason || '?'); }));
    const cw = Math.min(Math.max(rawWeek(today()), 0), P.weeks);
    return {
      app: 'workout-coach', schema: SCHEMA, exportedAt: new Date().toISOString(),
      person: { id: P.id, name: P.name }, programme: { title: P.title, version: P.version, weeks: P.weeks },
      startDate: settings.startDate || null, currentWeek: rawWeek(today()),
      gymDays: (settings.gymDays || []).map((i) => DAYS[i]), climbDays: (settings.climbDays || []).map((i) => DAYS[i]),
      summary: {
        gymSessions: sessions.length, climbingSessions: climbs.length,
        sportSessions: Object.fromEntries(SP.kinds.map((k) => [k.id, climbs.filter((c) => kindOf(c) === k).length])),
        weeksWithAtLeastOneSession: adherence() == null ? null : adherence() + '%',
        perWeek: Array.from({ length: cw }, (_, i) => ({ week: i + 1, gym: sessionsInWeek(i + 1).map((s) => s.session).join('') || '-', climbs: climbs.filter((c) => rawWeek(c.date) === i + 1).map((c) => kindOf(c).id).join(',') || '-' })),
        skippedExercises: skips,
        bestTests: Object.fromEntries(P.tests.map((t) => [t.id, best(t.id)])),
        exerciseFeedback: exerciseFeedback(),
      },
      sessions: sessions.map((s) => ({
        date: s.date, week: s.week, phase: s.phase, session: s.session, minutes: s.minutes || null, rpe: s.rpe ? Number(s.rpe) : null, review: s.review || undefined, notes: s.notes || undefined,
        exercises: s.blocks.map((b) => ({
          ex: b.ex, target: b.target,
          status: b.skipped ? 'skipped' : b.sets.every((x) => x.done) ? 'done' : b.sets.some((x) => x.done) ? 'partial' : 'not done',
          reason: b.skipped ? b.reason : undefined,
          feel: b.feel || undefined,
          sets: b.skipped ? undefined : b.sets.filter((x) => x.done).map((x) => (x.kg ? `${x.v || '?'}x${x.kg}kg` : x.v || 'done')),
          note: b.comment || undefined,
        })),
      })),
      tests, climbs: climbs.map((c) => Object.assign({}, c, { kind: kindOf(c).id })),
    };
  }
  function viewShare() {
    const json = JSON.stringify(buildExport());
    return `<section class="glass pad hl"><h2>Send to your coach</h2>
      <p class="muted">At each check-in (or whenever you like), share this and your plan gets adjusted.</p>
      ${navigator.share ? '<button class="btn primary block lg" data-act="share">Share…</button>' : ''}
      <button class="btn block ${navigator.share ? '' : 'primary lg'}" data-act="copy">Copy to clipboard</button>
      <details class="raw"><summary>Show data</summary><textarea id="exportBox" rows="8" readonly>${esc(json)}</textarea></details></section>
      <section class="glass pad"><h3>Backup</h3>
      <p class="muted small">Everything is saved on this phone only. Save a backup to Files now and then, and load it here if you change phone.</p>
      <button class="btn block" data-act="download">Save backup file</button>
      <label class="btn block ghost filebtn">Restore from backup<input type="file" id="importFile" accept=".json,application/json"></label></section>
      <section class="glass pad"><h3>Settings</h3>
      <p class="muted small">Started ${esc(settings.startDate ? fmt(settings.startDate) : '–')} · gym ${(settings.gymDays || []).map((i) => DAYS[i]).join(', ') || '–'} · ${esc(SP.short)} ${(settings.climbDays || []).map((i) => DAYS[i]).join(', ') || '–'}</p>
      <button class="btn block" data-act="editSetup">Change start date or days</button>
      ${Object.keys(REG).length > 1 ? `<div class="row wrap">${Object.values(REG).map((p) => `<a class="chip ${p.id === pid ? 'on' : ''}" href="?p=${encodeURIComponent(p.id)}">${esc(p.name)}</a>`).join('')}</div>` : ''}
      </section>
      <p class="muted small center">Tip: in Safari tap <b>Share → Add to Home Screen</b> to open this like an app.</p>`;
  }

  // ---------- actions ----------
  const persist = () => save('draft', draft);
  const enterSession = () => { inSession = true; render(); window.scrollTo(0, 0); };
  function startSession(sid, d) {
    const go = () => { draft = newDraft(sid, d); persist(); enterSession(); };
    if (draft && (draft.session !== sid || draft.date !== d)) {
      return confirmSheet('Workout in progress', `You have ${draft.sessionName} open. Start a new one instead?`, 'Discard it and start new', go, true);
    }
    if (draft) return enterSession();
    go();
  }

  const actions = {
    pick: (el) => { sel = el.dataset.d; render(); },
    shift: (el) => { sel = addDays(sel, +el.dataset.n); render(); },
    shiftM: (el) => { const d = parse(sel); d.setDate(1); d.setMonth(d.getMonth() + +el.dataset.n); sel = iso(d); render(); },
    month: () => { monthOpen = !monthOpen; render(); },
    toggleDay: (el) => el.classList.toggle('on'),
    saveSetup: () => {
      const start = document.getElementById('sStart').value;
      if (!start) return toast('Pick a start date');
      settings.startDate = start;
      settings.gymDays = [...document.querySelectorAll('#sGym .on')].map((b) => +b.dataset.i);
      settings.climbDays = [...document.querySelectorAll('#sClimb .on')].map((b) => +b.dataset.i);
      delete settings.editing; save('settings', settings);
      if (!settings.gymDays.length) toast('No gym days picked. You can still start a workout from the week card.');
      render(); window.scrollTo(0, 0);
    },
    editSetup: () => { settings.editing = true; render(); window.scrollTo(0, 0); },
    start: (el) => startSession(el.dataset.s, sel),
    resume: enterSession,
    recordSheet: () => {
      const wk = clampWeek(rawWeek(sel)), ses = phaseFor(wk).sessions, inWeek = sessionsInWeek(wk);
      openSheet(`<small class="eyebrow">${esc(sel === today() ? 'Today' : fmt(sel))}</small><h2>Which workout?</h2>
        <div class="choices">${ses.map((s, i) => {
          const did = inWeek.some((x) => x.session === s.id), [n1, n2] = splitName(s.name);
          return `<button class="choice ${did ? 'did' : ''}" data-sheet="${i}"><b>${did ? '✓ ' : ''}${esc(n1)}</b><small>${esc(n2)}</small><small>${s.minutes} min · ${s.blocks.length} exercises</small></button>`;
        }).join('')}</div>
        <button class="btn ghost block" data-act="closeSheet">Cancel</button>`, ses.map((s) => () => startSession(s.id, sel)));
    },
    previewSession: (el) => {
      const wk = clampWeek(rawWeek(sel)), s = phaseFor(wk).sessions.find((x) => x.id === el.dataset.s);
      openSheet(`<small class="eyebrow">About ${s.minutes} min</small><h2>${esc(s.name)}</h2>${bodyMap(loadOf(s.blocks))}${sessionPreview(s)}
        <button class="btn primary block lg" data-sheet="0">Start · ${esc(sel === today() ? 'today' : fmt(sel))}</button>
        <button class="btn ghost block" data-act="closeSheet">Close</button>`, [() => startSession(s.id, sel)]);
    },
    leaveSession: () => { inSession = false; render(); window.scrollTo(0, 0); },
    warm: () => { draft.warmup = !draft.warmup; persist(); render(); },
    tick: (el) => {
      const i = +el.dataset.b, j = +el.dataset.s, b = draft.blocks[i], s = b.sets[j];
      s.done = !s.done;
      if (s.done && !s.v) s.v = firstNum(b.reps) || '';
      if (s.done && !s.kg && ex(b.ex).weighted) { const prev = b.sets.slice(0, j).reverse().find((x) => x.kg); if (prev) s.kg = prev.kg; }
      persist(); rerenderBlock(i);
      if (!s.done) return;
      if (b.sets.every((x) => x.done)) {
        stopTimer();
        const next = document.getElementById('blk' + (i + 1)) || document.getElementById('finish');
        setTimeout(() => next && next.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
      } else startTimer(b.rest);
    },
    addset: (el) => { const i = +el.dataset.i, b = draft.blocks[i], l = b.sets[b.sets.length - 1]; b.sets.push({ v: '', kg: l ? l.kg : '', done: false }); persist(); rerenderBlock(i); },
    skip: (el) => {
      const i = +el.dataset.i, reasons = ['Ran out of time', 'Equipment busy', 'Too hard', 'Pain or discomfort', 'Didn’t understand it', 'Other'];
      openSheet(`<h3>Skip ${esc(ex(draft.blocks[i].ex).name)}?</h3><p class="muted small">Why? It helps adjust your plan.</p>
        <div class="reasons">${reasons.map((r, k) => `<button class="btn" data-sheet="${k}">${esc(r)}</button>`).join('')}</div>
        <button class="btn ghost block" data-act="closeSheet">Cancel</button>`,
      reasons.map((r) => () => { const b = draft.blocks[i]; b.skipped = true; b.reason = r; persist(); rerenderBlock(i); }));
    },
    unskip: (el) => { const i = +el.dataset.i, b = draft.blocks[i]; b.skipped = false; b.reason = ''; persist(); rerenderBlock(i); },
    how: (el) => howSheet(el.dataset.ex),
    feel: (el) => { const i = +el.dataset.b, b = draft.blocks[i]; b.feel = b.feel === el.dataset.v ? '' : el.dataset.v; persist(); rerenderBlock(i); },
    review: (el) => { draft.review = draft.review === el.dataset.v ? '' : el.dataset.v; persist(); el.parentElement.querySelectorAll('button').forEach((x) => { x.className = x.dataset.v === draft.review ? 'on ' + x.dataset.v : ''; }); },
    closeSheet: () => closeSheet(),
    seg: (el) => el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)),
    discard: () => confirmSheet('Discard this workout?', 'Nothing from it will be saved.', 'Discard', () => { draft = null; save('draft', null); stopTimer(); inSession = false; render(); }, true),
    finish: () => {
      const untouched = draft.blocks.filter((b) => !b.skipped && !b.sets.some((s) => s.done)).length;
      const doSave = () => {
        const rec = Object.assign({}, draft, { minutes: Math.round((Date.now() - draft.startedAt) / 60000), rpe: draft.rpe || '6', week: settings.startDate ? clampWeek(rawWeek(draft.date)) : draft.week });
        if (rec.minutes > 240) rec.minutes = null;
        sessions.push(rec); sessions.sort((a, b) => (a.date < b.date ? -1 : 1)); save('sessions', sessions);
        draft = null; save('draft', null); stopTimer(); inSession = false; sel = rec.date;
        render(); window.scrollTo(0, 0); toast('Workout saved. Nice work! 💪');
      };
      if (untouched) confirmSheet(`${untouched} exercise${untouched > 1 ? 's' : ''} not ticked`, 'They’ll be saved as not done. Use Skip if you want to say why.', 'Save anyway', doSave);
      else doSave();
    },
    testSheet: () => testSheet(),
    climbSheet: () => climbSheet(),
    delSession: (el) => confirmSheet('Delete this workout?', '', 'Delete', () => { sessions = sessions.filter((s) => s.id !== el.dataset.id); save('sessions', sessions); render(); }, true),
    delClimb: (el) => confirmSheet('Delete this climb?', '', 'Delete', () => { climbs = climbs.filter((c) => c.id !== el.dataset.id); save('climbs', climbs); render(); }, true),
    share: () => { navigator.share({ title: `${P.name} workout log`, text: JSON.stringify(buildExport()) }).catch(() => {}); },
    copy: () => {
      const text = JSON.stringify(buildExport());
      const fallback = () => { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length); document.execCommand('copy'); t.remove(); };
      (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text) : Promise.reject()).catch(fallback).finally(() => toast('Copied. Paste it into the chat.'));
    },
    download: () => {
      const full = Object.assign(buildExport(), { raw: { settings, sessions, tests, climbs } });
      const blob = new Blob([JSON.stringify(full, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${pid}-workout-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
    const fn = actions[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el); }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!draft || !inSession) return;
    if (el.dataset.b != null && el.dataset.k) {
      const b = draft.blocks[+el.dataset.b];
      if (el.dataset.s != null) {
        const j = +el.dataset.s;
        b.sets[j][el.dataset.k] = el.value;
        if (el.dataset.k === 'kg') b.sets.forEach((x, k) => {
          if (k <= j || x.done) return;
          x.kg = el.value;
          const inp = document.querySelector(`input[data-b="${el.dataset.b}"][data-s="${k}"][data-k="kg"]`);
          if (inp) inp.value = el.value;
        });
      } else b[el.dataset.k] = el.value;
      persist();
    } else if (el.dataset.f) {
      draft[el.dataset.f] = el.value;
      if (el.dataset.f === 'rpe') document.getElementById('rpev').textContent = el.value;
      persist();
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id !== 'importFile' || !e.target.files[0]) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (d.app !== 'workout-coach' || !d.person || d.person.id !== pid) throw new Error(`not a backup for ${P.name}`);
        if (!d.raw) throw new Error('use a file from “Save backup file”');
        confirmSheet('Restore backup?', 'This replaces everything on this phone with the backup.', 'Restore', () => {
          settings = d.raw.settings || {}; sessions = d.raw.sessions || []; tests = d.raw.tests || []; climbs = d.raw.climbs || [];
          save('settings', settings); save('sessions', sessions); save('tests', tests); save('climbs', climbs);
          render(); toast('Backup restored');
        });
      } catch (err) { toast('Could not load: ' + err.message); }
    };
    r.readAsText(e.target.files[0]);
    e.target.value = '';
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  render();
})();

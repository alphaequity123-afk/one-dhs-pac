'use strict';
/* Plays the slides described in window.COURSE. Every course uses this one player: the courses in One DSD and One DHS, the lessons
   in Rise, and everything made in Slide Builder. What a person types or picks on a slide is never saved or sent anywhere. */
(() => {
const $ = id => document.getElementById(id);
const RISE = document.documentElement.dataset.mode === 'rise';
const EDITOR = 'slide-builder://app', IN_EDITOR = location.protocol === 'slide-builder:';
const stage = $('stage'), aside = $('aside'), audio = $('aud'), view = $('viewport');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const eyebrow = t => t ? `<p class="eyebrow">${esc(t)}</p>` : '';
const list = (items, css = 'plain') => `<ul class="${css}">${items.map(t => `<li>${css === 'ticks' ? icon('tick') : ''}<span>${esc(t)}</span></li>`).join('')}</ul>`;
const NAMES = {goals:'In this lesson', idea:'The idea', panels:'Look closer', tabs:'Compare', steps:'Step by step', cards:'Turn each one over',
  sort:'Sort it', check:'Check your thinking', checklist:'Check your own work', reflect:'Reflect', match:'Match them up', sheet:'Bring it into your work', close:'Closing'};
const TAGS = {'affirm-extend':['good','What worked'],'normalize-reframe':['think','Another way to see it'],'compare-coach':['think','Compare'],
  'another-perspective':['think','Another perspective'],'reflective-prompt':['think','Think about'],'feed-forward':['good','Next time']};
/* Slides that wait for the person: the narration never moves on from these by itself, and their transcript starts closed. */
const ASKS = new Set(['check', 'match', 'sort', 'cards', 'reflect', 'sheet']);
let C = window.COURSE, UNIT = 'Lesson', site = '';
let mode = 'live';   // while a course is being written, Slide Builder sends it here and the page is in "edit" or "try" mode
const S = {i:0, deck:[], mem:new Map(), transcript:null, askTranscript:false, role:null, sim:null, speed:1, begun:false, place:0};
const cur = () => S.deck[S.i];
const mem = () => { const k = cur().key + (cur().byRole ? S.role : ''); if (!S.mem.has(k)) S.mem.set(k, {}); return S.mem.get(k); };
const version = () => C.versions[S.role];

/* ---------- the course ---------- */
function take(course) {
  C = course;
  UNIT = C.unit || (C.slides ? 'Part' : 'Lesson');
  site = (C.siteFromAddress || C.byAddress) && new URLSearchParams(location.search).get('site') === 'dhs' ? 'One DHS' : C.site;
  $('hsite').textContent = site;
  $('courseName').textContent = C.title;
  S.role ??= C.versions ? Object.keys(C.versions)[0] : null;
  S.transcript ??= !!(C.transcript || C.slides);
  S.deck = C.slides ? fromSlideBuilder() : fromLessons();
  if ($('menu')) $('menuList').innerHTML = C.lessons.map((L, i) =>
    `<li><button data-go="${L.start}"><span class="menu-index">${L.n ?? i + 1}</span>${esc(L.title)}</button></li>`).join('');
}
function fromLessons() {
  const deck = [];
  if (!RISE) deck.push({type:'title', key:'title', photo:C.photo, alt:C.alt});
  C.lessons.forEach((L, li) => {
    L.start = deck.length;
    if (L.open !== false) deck.push({type:'open', L, key:li + ':open', audio:L.audio, photo:L.photo, alt:L.alt});
    L.slides.forEach((s, k) => deck.push({photo:L.photo, alt:L.alt, ...s, L, key:li + ':' + k}));
  });
  return deck;
}
/* A course made in Slide Builder lists its slides in order, each with the number of its part. Here it takes the shape of every other course. */
const RENAMED = {points:'talk', cards:'list', flip:'cards', question:'check'};
const BORROWS = new Set(['talk', 'check', 'reflect', 'close']);   // without a photo of their own, these show the first photo of their part
function fromSlideBuilder() {
  const first = part => C.slides.find(s => s.photo && (part == null || s.part === part))?.photo;
  C.lessons = C.parts.map((title, i) => ({title, n:i + 1, start:C.slides.findIndex(s => s.part === i)}));
  return C.slides.map((s, i) => {
    const L = C.lessons[s.part], type = RENAMED[s.kind] || s.kind, photo = s.photo || (BORROWS.has(type) ? first(s.part) || first() : null);
    return {...s, type, key:s.id, L, heading:s.title, mix:true, photo:photo?.src, alt:s.photo?.alt ?? '', credit:C.credit,
      eyebrow:type === 'cover' ? s.kicker : L.start === i && type !== 'close' ? (C.parts.length > 1 ? `Part ${L.n} of ${C.parts.length} · ` : '') + L.title : NAMES[type] || L.title,
      lines:s.points, question:s.title, options:s.options?.map(o => ({text:o.text, good:o.right, feedback:o.feedback})),
      audio:s.audio && {file:s.audio.src, dur:s.audio.seconds, cues:s.audio.cues}};
  });
}
/* Answers are mixed for a learner, and stay as written while the course is being edited. */
function order(d, items) {
  const straight = items.map((_, i) => i);
  if (!d.mix) return straight;
  const m = mem();
  if (m.order?.length !== items.length) {
    m.order = straight;
    if (mode !== 'edit') for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [m.order[i], m.order[j]] = [m.order[j], m.order[i]]; }
  }
  return m.order;
}

/* Courses made in Slide Builder remember, on this device only, the slide a person reached and how they like the narration. */
const keep = {
  get(name) { if (IN_EDITOR || !C.slides) return null; try { return JSON.parse(localStorage.getItem('slide-course:' + name)); } catch { return null; } },
  set(name, value) { if (IN_EDITOR || !C.slides) return; try { localStorage.setItem('slide-course:' + name, JSON.stringify(value)); } catch { /* storage is off: the course still works */ } }
};
/* A learning system (SCORM 1.2), when the course was opened from one. */
const lms = IN_EDITOR || !C?.slides ? null : (() => {
  const find = w => { for (let i = 0; w && i < 12; i++) { try { if (w.API) return w.API; } catch { return null; } if (w.parent === w) return null; w = w.parent; } return null; };
  let api = null; try { api = find(window) || (window.opener ? find(window.opener) : null); } catch { api = null; }
  if (!api) return null;
  const call = (name, ...args) => { try { return String(api[name](...args)); } catch { return ''; } };
  if (call('LMSInitialize', '') !== 'true') return null;
  const begun = Date.now(), two = n => String(n).padStart(2, '0'); let over = false;
  if (!/^(completed|passed)$/.test(call('LMSGetValue', 'cmi.core.lesson_status'))) call('LMSSetValue', 'cmi.core.lesson_status', 'incomplete');
  call('LMSCommit', '');
  const end = () => {
    if (over) return; over = true;
    const s = Math.floor((Date.now() - begun) / 1000);
    call('LMSSetValue', 'cmi.core.session_time', `${String(Math.floor(s / 3600)).padStart(4, '0')}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`);
    call('LMSSetValue', 'cmi.core.exit', 'suspend'); call('LMSCommit', ''); call('LMSFinish', '');
  };
  addEventListener('pagehide', end); addEventListener('beforeunload', end);
  return {
    place: () => call('LMSGetValue', 'cmi.core.lesson_location'),
    reach(key, last) { if (over) return; call('LMSSetValue', 'cmi.core.lesson_location', key); if (last) call('LMSSetValue', 'cmi.core.lesson_status', 'completed'); call('LMSCommit', ''); }
  };
})();
const tell = (type, more) => { if (IN_EDITOR) parent.postMessage({type, ...more}, EDITOR); };

/* ---------- pieces shared by several slides ---------- */
const photo = (d, cls) => d.photo ? `<div class="frame ${cls}"><img src="${esc(d.photo)}" alt="${esc(d.alt)}"></div>` : d.type === 'cover' && mode === 'edit' ? '<div class="empty-photo">The photo goes here</div>' : '';
/* Paragraphs, with lines that start with a bullet gathered into lists. */
const prose = ps => ps.map(p => p.startsWith('• ') ? `<li>${esc(p.slice(2))}</li>` : `<p>${esc(p)}</p>`).join('').replace(/(<li>.*?<\/li>)+(?=<p>|$)/g, m => `<ul class="plain">${m}</ul>`);
const more = (d, ps = d.more, label = 'Read more') => !ps?.length ? '' :
  `<div class="more"><button data-more aria-expanded="false">${label}${icon('chevron', 'chev')}</button><div class="more-text" hidden>${prose(ps)}</div></div>`;
const intro = (d, name) => eyebrow(name || d.eyebrow || NAMES[d.type]) + `<h2 tabindex="-1">${esc(d.heading)}</h2>` + (d.line ? `<p class="lead">${esc(d.line)}</p>` : '');
const callout = d => d.callout ? `<p class="callout">${esc(d.callout)}</p>` : '';
const source = d => d.source ? `<p class="source">${esc(d.source)}</p>` : '';
const showing = d => ASKS.has(d.type) ? S.askTranscript : S.transcript;
const narration = d => !d.audio ? '' : `<section class="narr" id="narr" ${showing(d) ? '' : 'hidden'}><h3 tabindex="-1">${icon('audio')}Transcript</h3><p>${d.audio.cues.length ? d.audio.cues.map((q, i) => `<span data-cue="${i}">${esc(q.t)}</span>`).join(' ') : esc(d.said)}</p></section>`;
/* True when the very next slide is narrated too, so playing can carry on. */
const carriesOn = d => { const n = S.deck[S.i + 1]; return !!n?.audio && n.L === d.L && !ASKS.has(d.type) && d.type !== 'links'; };
const player = d => !d.audio ? '' : `<div class="sound"><div class="player">
  <div class="transport"><button id="play" class="primary" aria-label="Play narration">${icon('play-icon')}</button><span id="time">0:00</span>
  <input type="range" id="seek" min="0" step="0.1" value="0" aria-label="Narration position"><span id="length"></span></div>
  <div class="options">${carriesOn(d) || (C.slides && S.i < S.deck.length - 1) ? `<label class="switch-label"><input type="checkbox" id="auto" ${S.keep === false ? '' : 'checked'}><span class="switch" aria-hidden="true"></span>Keep playing</label>` : `<span class="player-label">Listen to the ${d.type === 'close' ? 'closing' : d.type === 'open' ? 'introduction' : 'narration'}</span>`}
  <button id="showText" aria-expanded="${showing(d)}" aria-controls="narr">${icon('text-icon')}<span>${showing(d) ? 'Hide' : 'Show'} transcript</span></button></div></div>
  <div id="audioError" role="status"></div><div id="cap" aria-hidden="true"></div></div>`;
/* The slide's own content on a board, with its narration under the heading. */
const board = (d, html, css = '') => ({main:intro(d) + callout(d) + more(d) + source(d) + player(d) + narration(d), side:`<div class="board ${css}">${html}</div>`});
const beside = (d, html) => ({main:intro(d) + html + source(d) + narration(d), side:photo(d, '') + player(d)});
const feedback = f => Array.isArray(f) ? f.map(x => { const [css, label] = TAGS[x.style] || ['think', '']; return `<div class="fb ${css}"><b>${label}</b><p>${esc(x.text)}</p></div>`; }).join('')
  : `<div class="fb ${f.good ? 'good' : 'think'}"><b>${f.good ? 'That’s right' : 'Not quite'}</b><p>${esc(f.text)}</p></div>`;
const choices = (items, picked, shown = items.map((_, j) => j)) => `<div class="choices">${shown.map((j, n) =>
  `<button class="choice" data-choice="${j}" aria-pressed="${j === picked}"><span aria-hidden="true">${String.fromCharCode(65 + n)}</span><span>${esc(items[j].text)}</span></button>`).join('')}</div>`;
const mark = (n, seen) => `<span class="mark" aria-hidden="true">${seen ? icon('tick') : n}</span>`;
/* On the One DHS site, links to One DSD pages open the same page on One DHS. */
const ownSite = href => site === 'One DHS' ? href.replace('//dsd.peopleaccessculture.com/', '//dhs.peopleaccessculture.com/') : href;

/* ---------- one drawing function per kind of slide ---------- */
const DRAW = {
  title: d => ({page:'title', main:eyebrow(C.eyebrow || 'Course') + `<h1 tabindex="-1">${esc(C.title)}</h1><p class="lead">${esc(C.lead)}</p><p><button class="primary" data-go="1">Begin${icon('arrow')}</button></p>`, side:photo(d, 'shape')}),
  /* The cover of a narrated course is its title page. Once the person begins, the same page holds its narration. */
  cover: d => {
    const main = eyebrow(d.eyebrow) + `<h1 tabindex="-1">${esc(d.heading)}</h1>` + (d.line ? `<p class="lead">${esc(d.line)}</p>` : '');
    if (S.begun) return {page:'cover', main:main + narration(d), side:photo(d, 'shape') + player(d)};
    return {page:'title', main:main + `<p class="start">${S.place ? `<button class="primary" data-begin="${S.place}">Continue where you left off${icon('arrow')}</button><button class="outline" data-begin="0">Start from the beginning</button>` : `<button class="primary" data-begin="0">Begin${icon('arrow')}</button>`}</p>`, side:photo(d, 'shape')};
  },
  open: d => ({page:'open', main:eyebrow(d.L.tag || `${UNIT} ${d.L.n} of ${C.count}`) + `<h1 tabindex="-1">${esc(d.L.title)}</h1>` + (d.L.lead ? `<p class="lead">${esc(d.L.lead)}</p>` : '') + narration(d), side:photo(d, 'shape') + player(d)}),
  close: d => ({page:'close', main:eyebrow(NAMES.close) + `<h1 tabindex="-1">${esc(d.heading)}</h1><p class="lead">${esc(d.line)}</p>` + more(d) + narration(d) +
      (d.links?.length ? `<div class="links">${d.links.map(l => `<a href="${esc(l.href)}" download>${icon('page')}${esc(l.text)}</a>`).join('')}</div>` : '') + (d.credit ? `<p class="credit">${esc(d.credit)}</p>` : ''),
    side:photo(d, 'shape') + player(d)}),
  talk: d => ({main:eyebrow(d.eyebrow || d.L.title) + `<h2 tabindex="-1">${esc(d.heading)}</h2>` + list(d.lines, 'lines') + source(d) + narration(d), side:photo(d, '') + player(d)}),
  goals: d => ({main:intro(d) + more(d), side:`<div class="board"><h3 class="board-title">You will practice</h3>${list(d.points, 'ticks')}</div>`}),
  idea: d => ({main:intro(d) + more(d), side:d.callout ? `<div class="board quote-card">${callout(d)}</div>` : photo(d, '')}),
  panels: d => {
    const m = mem(), seen = m.seen ||= [];
    return board(d, d.items.map((p, i) => {
      const open = m.open === i;
      return `<div class="panel ${open ? 'open' : ''} ${seen.includes(i) ? 'seen' : ''}"><h3><button data-panel="${i}" aria-expanded="${open}" aria-controls="p${i}">${mark(i + 1, seen.includes(i))}<span>${esc(p.title)}</span>${icon('chevron', 'chev')}</button></h3><div class="panel-text" id="p${i}" ${open ? '' : 'hidden'}>${esc(p.text)}</div></div>`;
    }).join(''));
  },
  tabs: d => {
    const at = mem().at || 0;
    return board(d, `<div class="tablist" role="tablist" aria-label="${esc(d.heading)}">${d.items.map((t, i) =>
      `<button role="tab" id="t${i}" data-tab="${i}" aria-selected="${i === at}" aria-controls="tabtext" tabindex="${i === at ? 0 : -1}">${esc(t.title)}</button>`).join('')}</div>
      <div class="card" role="tabpanel" id="tabtext" aria-labelledby="t${at}" tabindex="0">${esc(d.items[at].text)}</div>`);
  },
  steps: d => {
    const m = mem(), seen = m.seen ||= [], at = m.at ?? 0;
    if (!seen.includes(at) && m.at != null) seen.push(at);
    return board(d, `<ol class="path">${d.items.map((s, i) => {
      const open = i === at;
      return `<li class="${open ? 'open' : ''} ${seen.includes(i) && !open ? 'seen' : ''}">${mark(i + 1, seen.includes(i) && !open)}<button class="step-title" data-step="${i}" aria-expanded="${open}">${esc(s.title)}</button>
        ${open ? `<div class="step-body"><p>${esc(s.text)}</p>${i < d.items.length - 1 ? `<button class="outline" data-step="${i + 1}">Next step${icon('arrow')}</button>` : ''}</div>` : ''}</li>`;
    }).join('')}</ol>${d.end && at === d.items.length - 1 ? `<div class="tryit"><h3>${esc(d.end.title)}</h3><p>${esc(d.end.text)}</p></div>` : ''}`);
  },
  cards: d => {
    const turned = mem().turned ||= [];
    return board(d, `<div class="flips">${d.items.map((c, i) => {
      const t = turned.includes(i);
      return `<button class="flip ${t ? 'turned' : ''}" data-flip="${i}" aria-expanded="${t}"><span class="front" aria-hidden="${t}">${esc(c.front)}${icon('turn')}</span><span class="back" aria-hidden="${!t}">${esc(c.back)}${icon('turn')}</span></button>`;
    }).join('')}</div>`);
  },
  sort: d => {
    const m = mem(), items = order(d, d.items).map(i => d.items[i]); m.at ??= 0;
    const done = m.at >= items.length, bins = d.bins.map((name, j) => ({name, j, pile:items.slice(0, m.at).filter(x => x.bin === j)})).filter(b => b.name.trim());
    return board(d, `<div class="sort-card ${done ? 'done' : ''}" ${done ? '' : 'draggable="true"'} tabindex="-1">${done ? 'All sorted.' : esc(items[m.at].text)}</div>
      ${done ? '' : `<p class="sort-ask" id="ask">Where does it belong?</p><div class="bins" role="group" aria-labelledby="ask">${bins.map(b => `<button class="bin" data-bin="${b.j}">${esc(b.name)}</button>`).join('')}</div>`}
      <p class="sort-msg ${m.good ? 'good' : 'think'}">${esc(m.msg || '')}</p>
      ${m.at ? `<div class="piles">${bins.map(b => `<div class="pile"><h3>${esc(b.name)}</h3><ul>${b.pile.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
      ${done ? `<p style="margin-top:1rem"><button class="outline" data-again>Sort them again</button></p>` : ''}`);
  },
  checklist: d => {
    const m = mem(), on = m.on ||= [], why = m.why ||= [];
    return board(d, `<ul class="selfcheck">${d.items.map((t, i) =>
      `<li><div class="check-row"><label><input type="checkbox" data-tick="${i}" ${on.includes(i) ? 'checked' : ''}><span>${esc(t.title)}</span></label>
       <button class="why" data-why="${i}" aria-expanded="${why.includes(i)}" aria-controls="w${i}" aria-label="Why this matters: ${esc(t.title)}">${icon('chevron', 'chev')}</button></div><p id="w${i}" ${why.includes(i) ? '' : 'hidden'}>${esc(t.text)}</p></li>`).join('')}</ul>`);
  },
  check: d => {
    const p = mem().pick, o = d.options[p], scene = d.scene?.length;
    const ask = `<h2 class="question" tabindex="-1">${esc(d.question)}</h2>` + choices(d.options, p, order(d, d.options)) +
        `<div class="feedback">${o ? feedback(Array.isArray(o.feedback) ? o.feedback : {good:o.good, text:o.feedback}) + (o.good ? '' : '<p>Try another response to compare.</p>') : ''}</div>` + (o ? more(d, d.after, 'Read more about this example') : '');
    /* The situation always comes before the question, on screen and when read aloud. */
    return scene ? {side:ask, main:eyebrow(NAMES.check) + `<div class="board" id="setup" tabindex="-1">${d.setup ? `<p class="scene-setup">${esc(d.setup)}</p>` : ''}<ul class="scene">${d.scene.map(x => `<li><b>${esc(x.who)}</b><q>${esc(x.says)}</q></li>`).join('')}</ul></div>`}
      : {main:eyebrow(d.eyebrow || NAMES.check) + (d.setup ? `<p id="setup" tabindex="-1">${esc(d.setup)}</p>` : '') + ask, side:photo(d, 'check-photo') + player(d) + narration(d)};
  },
  reflect: d => {
    const m = mem(); m.notes ||= {};
    return {main:eyebrow(d.eyebrow || NAMES.reflect) + `<h2 tabindex="-1">${esc(d.heading || 'Take a minute with these')}</h2>` + (d.line ? `<p>${esc(d.line)}</p>` : '') + (d.prompt ? `<p class="callout">${esc(d.prompt)}</p>` : '') +
        (d.questions ? `<fieldset><legend class="sr">Choose a question to think about</legend><div class="thoughts">${d.questions.map((q, i) =>
          `<label class="thought"><input type="radio" name="thought" value="${i}" ${m.pick === i ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div></fieldset>` : '') +
        `<label class="label" for="note" id="noteLabel">${noteLabel(m)}</label><p class="hint" id="noteHint">Your notes stay on this page and disappear when you close it${RISE ? ' or open another lesson' : ''}.</p>
         <textarea id="note" aria-describedby="noteHint">${esc(m.notes[m.pick ?? 'all'])}</textarea>
         <div class="note-row"><button class="outline" data-copy>${icon('copy')}Copy my notes</button><span role="status" id="copied"></span></div>` + more(d),
      side:photo(d, 'reflect-photo') + player(d) + narration(d) + (d.callout ? `<p class="remember">${esc(d.callout)}</p>` : '') + (d.tryit ? `<div class="tryit"><h3>Try it with your own work</h3><p>${esc(d.tryit)}</p></div>` : '')};
  },
  role: d => ({main:eyebrow(d.eyebrow || 'Practice') + `<h1 tabindex="-1">${esc(d.heading)}</h1><p class="lead">${esc(d.line)}</p><label class="label" for="role">Your role</label>
      <div class="select-wrap"><select id="role">${Object.entries(C.versions).map(([id, v]) => `<option value="${esc(id)}" ${id === S.role ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>${icon('chevron')}</div>`, side:photo(d, 'shape'), page:'open'}),
  simIntro: d => { const s = version().sim; S.sim = null;
    return {main:eyebrow('Practice · ' + version().label) + `<h2 tabindex="-1">${esc(s.title)}</h2><p>${esc(s.intro)}</p><h3>Your role</h3><p>${esc(s.learner_role)}</p>`, side:`<div class="board"><h3 class="board-title">What has happened</h3><p>${esc(s.background)}</p></div><p class="card">Each response shows what it leads to, and you can try another.</p>`}; },
  sim: d => {
    const s = version().sim; S.sim ||= {id:s.start, pick:null, path:[]};
    if (S.sim.id === 'end') return {main:eyebrow('What you practiced') + `<h2 tabindex="-1">${esc(s.title)}</h2>` + list(s.practiced || []) + '<p><button class="outline" data-restart>Try different responses</button></p>',
      side:`<div class="tryit"><h3>This week</h3>${list(s.this_week || [])}</div>`};
    const x = s.decisions.find(q => q.id === S.sim.id), c = x.choices[S.sim.pick];
    /* The situation comes before the question here too. */
    return {main:eyebrow(x.recovery ? 'Practice · A chance to recover' : 'Practice') + `<div class="board" id="setup" tabindex="-1"><p>${esc(x.setup)}</p></div>`,
      side:`<h2 class="question" tabindex="-1">${esc(x.prompt)}</h2>` + choices(x.choices, S.sim.pick) + `<div class="feedback">${c ? `<div class="card"><h3>What happens</h3><p style="margin:.4rem 0 .8rem">${esc(c.consequence)}</p><div class="meas"><span>Learning: ${esc(c.measures.learning)}</span><span>Trust: ${esc(c.measures.trust)}</span><span>Engagement: ${esc(c.measures.engagement)}</span></div></div>${feedback(c.feedback)}<p><button class="primary" data-continue>${c.next === 'end' ? 'See what you practiced' : 'Continue'}${icon('arrow')}</button></p>` : ''}</div>`};
  },
  plan: d => ({main:eyebrow(NAMES.sheet) + `<h2 tabindex="-1">${esc(d.heading)}</h2><p class="lead">${esc(d.line)}</p>`, side:`<div class="board"><ul class="selfcheck">${d.items.map((t, i) =>
      `<li><label><input type="checkbox" data-tick="${i}" ${(mem().on ||= []).includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label></li>`).join('')}</ul></div>`}),
  /* These kinds come from Slide Builder. */
  list: d => { const items = `<ol class="marks">${d.items.map((t, i) => `<li>${mark(i + 1)}<span>${esc(t)}</span></li>`).join('')}</ol>`; return d.photo ? beside(d, items) : board(d, items); },
  timeline: d => board(d, `<ol class="path dates">${d.events.map(e => `<li><span class="mark" aria-hidden="true"></span><b>${esc(e.when)}</b><p>${esc(e.what)}</p></li>`).join('')}</ol>`),
  number: d => board(d, (d.caption ? `<p class="lead">${esc(d.caption)}</p>` : '') + `<p class="big" data-chars="${Math.max(6, ...String(d.number).split(/\s+/).map(w => w.length))}">${esc(d.number)}</p>` + (d.shares.length ? `<ul class="shares">${d.shares.map(x =>
      `<li><b>${esc(/%/.test(x.value) || !x.value ? x.value : x.value + '%')}</b><span>${esc(x.label)}</span><span class="track"><i data-share="${parseFloat(x.value) || 0}"></i></span></li>`).join('')}</ul>` : ''), 'stat'),
  quote: d => { const words = `“${esc(d.quote.replace(/^[“"]|[”"]$/g, ''))}”`; return d.photo ? beside(d, `<blockquote class="callout">${words}</blockquote>`) : board(d, `<blockquote class="callout">${words}</blockquote>`, 'quote-card'); },
  rows: d => board(d, `<dl class="rows">${d.rows.map(r => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.text)}</dd></div>`).join('')}</dl>`),
  match: d => {
    const m = mem(), picks = m.picks ||= {}, mixed = order(d, d.pairs), long = d.pairs.some(p => p.right.length > 24);
    return board(d, `<ul class="pairs${long ? ' long' : ''}">${d.pairs.map((p, i) => {
      const state = !m.checked ? '' : picks[i] === i ? 'right' : 'miss';
      return `<li class="${state}"><label for="m${i}">${esc(p.left)}${state === 'miss' ? '<small>Look at this one again.</small>' : ''}</label><div class="select-wrap"><select id="m${i}" data-match="${i}"><option value="">Choose a match</option>${mixed.map(j =>
        `<option value="${j}" ${picks[i] === j ? 'selected' : ''}>${esc(d.pairs[j].right)}</option>`).join('')}</select>${icon('chevron')}</div>${inFull(d.pairs[picks[i]]?.right)}</li>`;
    }).join('')}</ul><p class="act"><button class="primary" data-submit>Submit</button></p><div class="feedback">${!m.told ? '' : m.plain ? `<p>${esc(m.told)}</p>` : feedback({good:m.good, text:m.told})}</div>`, 'matching');
  },
  sheet: d => { const text = mem().text ||= {}; return board(d, `<div class="boxes">${d.fields.map((f, i) => `<label>${esc(f)}<textarea data-box="${i}">${esc(text[i])}</textarea></label>`).join('')}</div>
      <div class="note-row act"><button class="primary" data-print>${icon('print')}Print my sheet</button>${d.hint ? `<span class="hint">${esc(d.hint)}</span>` : ''}</div>`); },
  links: d => board(d, `<ul class="weblinks">${d.links.map(l => `<li><a href="${esc(ownSite(l.href || '#'))}" target="_blank" rel="noopener noreferrer"><span>${esc(l.text)}</span>${icon('out')}<span class="sr"> (opens in a new window)</span></a></li>`).join('')}</ul>`)
};
const noteLabel = m => m.pick == null ? 'Your notes (optional)' : 'Your notes on this question (optional)';
/* A closed list cannot wrap, so a long answer is also written out under it. */
const inFull = t => `<p class="picked${t?.length > 45 ? ' very' : ''}" aria-hidden="true">${t?.length > 24 ? esc(t) : ''}</p>`;

/* ---------- moving between slides ---------- */
/* The same photo stays on the page while the words around it change, so a 4K picture is not drawn again for every letter or answer. */
function fill(box, html) {
  const old = box.querySelector('.frame img');
  box.innerHTML = html;
  const now = box.querySelector('.frame img');
  if (old && now && old.getAttribute('src') === now.getAttribute('src')) { old.alt = now.alt; now.replaceWith(old); }
}
/* same: this slide is drawn again after an action, so its narration keeps its place. */
function render(same) {
  const d = cur(), last = S.i === S.deck.length - 1, r = DRAW[d.type](d), page = r.page || d.type;
  if (!same || !d.audio) stopAudio();
  document.body.dataset.page = page;
  document.body.classList.toggle('sheet', d.type === 'sheet');
  stage.innerHTML = r.main;
  fill(aside, r.side || '');
  aside.hidden = !r.side;
  for (const x of aside.querySelectorAll('[data-share]')) x.style.width = x.dataset.share + '%';
  for (const x of aside.querySelectorAll('[data-chars]')) x.style.setProperty('--chars', x.dataset.chars);
  seat(aside.contains($('play')));
  if ($('play')) prepareAudio(d.audio, same);
  $('controls').hidden = page === 'title';
  $('prev').disabled = S.i === 0;
  $('next').hidden = last;
  $('nextText').textContent = d.type === 'open' ? 'Start ' + UNIT.toLowerCase() : d.type === 'role' ? 'Start practice' : 'Next';
  $('onward').textContent = last ? C.onward || '' : '';
  const done = Math.round(S.i / Math.max(1, S.deck.length - 1) * 100);
  $('bar').style.width = done + '%';
  $('progress').setAttribute('aria-valuenow', done);
  if ($('menu')) [...$('menuList').querySelectorAll('[data-go]')].forEach((b, i, all) => {
    if (+b.dataset.go <= S.i && (!all[i + 1] || +all[i + 1].dataset.go > S.i)) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  const next = S.deck[S.i + 1]?.photo; if (next && next !== d.photo) new Image().src = next;
  if (last && RISE) window.parent.postMessage({type:'complete'}, '*');
}
/* In a narrow window the narration sits right under the heading, so it is in reach without going past the whole slide,
   and a slide's own list or table comes before its transcript. */
const narrow = matchMedia('(max-width:800px)');
let fromAside = false;
function seat(home) {
  if (home != null) fromAside = home;
  const words = $('narr'), board = aside.querySelector('.board');
  if (!RISE && words && board && !fromAside) { if (narrow.matches) board.after(words); else if (!stage.contains(words)) stage.append(words); }
  const box = document.querySelector('#slide .sound'), h = stage.querySelector('h1,h2');
  if (RISE || !box || !fromAside || !h || narrow.matches === stage.contains(box)) return;
  if (narrow.matches) (h.nextElementSibling?.matches('.lead') ? h.nextElementSibling : h).after(box);
  else { const f = aside.querySelector('.frame'); if (f) f.after(box); else aside.prepend(box); }
}
narrow.addEventListener('change', () => seat());
function go(i) {
  S.i = Math.min(S.deck.length - 1, Math.max(0, i));
  say('');
  render();
  if (RISE) $('top').scrollIntoView({block:'start'}); else { view.scrollTop = 0; window.scrollTo(0, 0); }
  (document.querySelector('#setup') || document.querySelector('#slide h1,#slide h2'))?.focus({preventScroll:true});
  if (mode === 'edit') tell('at', {id:cur().key});
  else if (C.slides && (S.i || S.begun)) { keep.set('at:' + C.id, cur().key); lms?.reach(cur().key, S.i === S.deck.length - 1); }
}
/* Going on turns the narration on when a chapter starts. It stays on from slide to slide until the person pauses it. */
function next() {
  if (cur().type === 'open' || C.slides) S.sound ??= true;
  S.begun = mode !== 'edit';
  go(S.i + 1);
  if (S.sound && S.keep !== false && cur().audio && mode !== 'edit') start();
}
/* The Begin button of a narrated course: its narration starts on the cover itself, or where the person left off. */
function begin(i) {
  if (mode === 'edit') return;
  S.begun = S.sound = true; S.place = 0;
  go(i || (S.deck[0].audio ? 0 : 1));
  start();
}
/* Reads a result aloud for screen readers. The area is always on the page, so the change is noticed. */
let saying = 0;
function say(text) {
  clearTimeout(saying);
  $('live').textContent = '';
  if (text) saying = setTimeout(() => { $('live').textContent = text; }, 150);
}
/* Redraw the same slide after an action and put the keyboard back where it was. */
function redraw(focus) {
  const y = view.scrollTop, top = window.scrollY, playing = !audio.paused;
  if (playing) pause();
  render(true);
  view.scrollTop = y;
  if (!RISE) window.scrollTo(0, top);
  if (focus) document.querySelector(focus)?.focus({preventScroll:true});
}
function showResult() {
  const f = document.querySelector('.feedback');
  f?.scrollIntoView({block:'nearest'});
  say(f?.innerText.replace(/\s+/g, ' ').trim());
}

$('prev').onclick = () => go(S.i - 1);
$('next').onclick = next;
if ($('menu')) {
  $('menuList').insertAdjacentHTML('beforebegin', `<div class="speed"><label for="speed">Narration speed</label><div class="select-wrap"><select id="speed">${[.8, 1, 1.25, 1.5].map(v => `<option value="${v}">${v}×</option>`).join('')}</select>${icon('chevron')}</div></div>`);
  $('speed').onchange = e => { S.speed = +e.target.value; audio.defaultPlaybackRate = audio.playbackRate = S.speed; keep.set('sound', {speed:S.speed, keep:S.keep}); };
  $('menuBtn').onclick = () => { pause(); $('speed').value = S.speed; $('menu').showModal(); $('menuList').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'}); };
  $('menuClose').onclick = () => $('menu').close();
  $('menu').addEventListener('click', e => { if (e.target === $('menu')) $('menu').close(); });
  $('menuList').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { $('menu').close(); S.begun ||= mode !== 'edit'; go(+b.dataset.go); } };
}
const toggle = (arr, v) => { const i = arr.indexOf(v); i < 0 ? arr.push(v) : arr.splice(i, 1); };
$('slide').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !cur()) return;
  const k = b.dataset, m = mem(), d = cur();
  if ('go' in k) return go(+k.go);
  if ('begin' in k) return begin(+k.begin);
  if ('more' in k) { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); b.nextElementSibling.hidden = !open; return; }
  if ('panel' in k) { const i = +k.panel; m.open = m.open === i ? null : i; if (!m.seen.includes(i)) m.seen.push(i); return redraw(`[data-panel="${i}"]`); }
  if ('tab' in k) { m.at = +k.tab; return redraw(`[data-tab="${k.tab}"]`); }
  if ('step' in k) { const from = m.at ?? 0; if (!m.seen.includes(from)) m.seen.push(from); m.at = +k.step; return redraw(`.step-title[data-step="${k.step}"]`); }
  if ('flip' in k) { const i = +k.flip; toggle(m.turned, i); const t = m.turned.includes(i); b.classList.toggle('turned', t); b.setAttribute('aria-expanded', t);
    b.querySelector('.front').setAttribute('aria-hidden', t); b.querySelector('.back').setAttribute('aria-hidden', !t); return; }
  if ('bin' in k) return place(+k.bin);
  if ('again' in k) { S.mem.delete(d.key); return redraw('.sort-card'); }
  if ('why' in k) { toggle(m.why, +k.why); const open = m.why.includes(+k.why); b.setAttribute('aria-expanded', open); $('w' + k.why).hidden = !open; return; }
  if ('choice' in k) {
    if (d.type === 'sim') S.sim.pick = +k.choice; else m.pick = +k.choice;
    redraw(`[data-choice="${k.choice}"]`);
    return showResult();
  }
  if ('submit' in k) {
    const all = d.pairs.every((_, i) => m.picks[i] != null);
    m.plain = !all; m.checked = all; m.good = all && d.pairs.every((_, i) => m.picks[i] === i);
    m.told = !all ? 'Choose a match for each one first.' : m.good ? d.good : d.again;
    redraw('[data-submit]');
    return showResult();
  }
  if ('continue' in k) { const c = version().sim.decisions.find(q => q.id === S.sim.id).choices[S.sim.pick]; S.sim.path.push(c.id); S.sim.id = c.next; S.sim.pick = null; return go(S.i); }
  if ('restart' in k) { S.sim = null; return go(S.i); }
  if ('copy' in k) return copyNotes(d, m);
  if ('print' in k && mode !== 'edit') { fillSheet(); window.print(); }
});
$('slide').addEventListener('input', e => {
  const t = e.target, m = mem();
  if (t.id === 'note') m.notes[m.pick ?? 'all'] = t.value;
  else if (t.name === 'thought') {
    if (m.pick == null && m.notes.all) { m.notes[+t.value] = m.notes.all; delete m.notes.all; }  // a note written first goes with the question
    m.pick = +t.value; $('note').value = m.notes[m.pick] || ''; $('noteLabel').textContent = noteLabel(m); }
  else if ('tick' in t.dataset) toggle(m.on, +t.dataset.tick);
  else if (t.id === 'role') { S.role = t.value; S.sim = null; }
  else if (t.id === 'auto') { S.keep = t.checked; keep.set('sound', {speed:S.speed, keep:S.keep}); }
  else if ('box' in t.dataset) m.text[t.dataset.box] = t.value;
  else if ('match' in t.dataset) {
    m.picks[t.dataset.match] = t.value === '' ? null : +t.value;
    t.closest('li').querySelector('.picked').outerHTML = inFull(cur().pairs[t.value]?.right);
    if (m.told) { m.told = ''; m.checked = false; redraw('#' + t.id); }   // a changed answer takes the last result away
  }
});

/* Sorting: choose a category, or carry the card to it with a mouse. */
function place(j) {
  const m = mem(), d = cur(), x = d.items[order(d, d.items)[m.at]];
  if (x.bin === j) { m.at++; m.good = true; m.msg = m.at < d.items.length ? 'Yes. Here is the next one.' : 'Yes. That is all of them.'; redraw('.sort-card'); }
  else { m.good = false; m.msg = 'Not that one. Read it again and try another.'; redraw(`[data-bin="${j}"]`); }
  say(m.msg);
}
$('slide').addEventListener('dragstart', e => { if (e.target.classList?.contains('sort-card')) { e.dataTransfer.setData('text/plain', 'card'); e.target.classList.add('dragging'); } });
$('slide').addEventListener('dragend', e => e.target.classList?.remove('dragging'));
$('slide').addEventListener('dragover', e => { const b = e.target.closest?.('.bin'); if (b) { e.preventDefault(); b.classList.add('over'); } });
$('slide').addEventListener('dragleave', e => e.target.closest?.('.bin')?.classList.remove('over'));
$('slide').addEventListener('drop', e => { const b = e.target.closest?.('.bin'); if (b) { e.preventDefault(); place(+b.dataset.bin); } });

async function copyNotes(d, m) {
  const text = Object.entries(m.notes).filter(([, v]) => v?.trim()).map(([k, v]) => [k === 'all' ? d.prompt : d.questions[k], v.trim()].filter(Boolean).join('\n')).join('\n\n');
  let ok = false;
  if (text) {
    const full = `${C.title}: ${d.L.title}\n\n${text}`;
    try { await navigator.clipboard.writeText(full); ok = true; }
    catch {
      const b = document.querySelector('[data-copy]'), t = document.createElement('textarea');
      t.value = full; t.className = 'sr'; b.after(t); t.focus({preventScroll:true}); t.select();
      ok = document.execCommand('copy'); t.remove(); b.focus({preventScroll:true});
    }
  }
  $('copied').textContent = !text ? 'Write a note first.' : ok ? 'Copied. You can paste it into your own file.' : 'Copying is blocked here. Select the text and copy it.';
}
/* A practice sheet prints as a page of its own, with what the person wrote. */
function fillSheet() {
  const d = cur(); if (d?.type !== 'sheet') return;
  $('print').innerHTML = `<small>${esc(site)} People, Access and Culture</small><h1>${esc(d.heading)}</h1>` + d.fields.map((f, i) => `<h2>${esc(f)}</h2><p>${esc(mem().text?.[i]) || '&nbsp;'}</p>`).join('');
}
addEventListener('beforeprint', fillSheet);

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mode === 'try' && !$('menu').open) { pause(); tell('leave'); return; }
  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || $('menu')?.open || !cur()) return;
  const tab = e.target.closest?.('[role=tab]');
  if (tab && /^Arrow(Left|Right)$/.test(e.key)) {
    const n = cur().items.length, i = (+tab.dataset.tab + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    mem().at = i; redraw(`[data-tab="${i}"]`); return;
  }
  if (tab || e.target.matches('textarea,select,input')) return;
  if (e.key === 'ArrowRight' && !$('next').hidden && !$('controls').hidden) next();
  else if (e.key === 'ArrowLeft' && S.i) go(S.i - 1);
});

/* ---------- narration ---------- */
let track = null, playing = false, active = -1, request = 0;
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function setPlaying(on) {
  playing = on;
  const b = $('play'); if (!b) return;
  b.setAttribute('aria-label', on ? 'Pause narration' : 'Play narration');
  b.querySelector('use').setAttribute('href', on ? '#i-pause-icon' : '#i-play-icon');
}
function pause() { ++request; audio.pause(); setPlaying(false); }
function stopAudio() { pause(); track = null; active = -1; }
function prepareAudio(a, same) {
  const fresh = audio.getAttribute('src') !== a.file;
  track = a; active = -1;
  if (fresh) { audio.src = a.file; audio.preload = 'auto'; } else if (!same) audio.currentTime = 0;
  audio.defaultPlaybackRate = audio.playbackRate = S.speed;
  $('seek').max = a.dur; $('length').textContent = clock(Math.round(a.dur));
  setPlaying(playing && !fresh); showTime(same && !fresh ? audio.currentTime : 0);
  $('play').onclick = () => { if (playing) { S.sound = false; pause(); } else start(); };
  $('seek').oninput = e => { audio.currentTime = +e.target.value; showTime(+e.target.value); };
  $('seek').onkeydown = e => {
    const by = {ArrowLeft:-5, ArrowDown:-5, ArrowRight:5, ArrowUp:5}[e.key];
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const t = Math.max(0, Math.min((track.dur || audio.duration || 0) - .1, audio.currentTime + by));
    audio.currentTime = t; showTime(t);
  };
  $('showText').onclick = e => {
    const on = !showing(cur()); S[ASKS.has(cur().type) ? 'askTranscript' : 'transcript'] = on;
    $('narr').hidden = !on; $('showText').setAttribute('aria-expanded', on); $('showText').querySelector('span').textContent = (on ? 'Hide' : 'Show') + ' transcript';
    if (on && e.isTrusted) document.querySelector('#narr h3').focus(); };
}
function showTime(t) {
  if (!track || !$('seek')) return;
  $('seek').value = t; $('time').textContent = clock(t);
  $('seek').setAttribute('aria-valuetext', `${clock(t)} of ${$('length').textContent}`);
  const i = playing || t > 0 ? track.cues.findIndex(q => t >= q.s && t < q.e) : -1;
  if (i === active) return;
  document.querySelector('.narr .is-active')?.classList.remove('is-active');
  active = i;
  if (i >= 0) { document.querySelector(`[data-cue="${i}"]`)?.classList.add('is-active'); $('cap').textContent = track.cues[i].t; }
  else if (!playing) $('cap').textContent = '';
}
function start() {
  if (!track) return;
  const id = ++request;
  S.sound = true;
  $('audioError').textContent = '';
  if (audio.error) audio.load();
  if (audio.ended || audio.currentTime >= track.dur - .05) audio.currentTime = 0;
  setPlaying(true);
  audio.play().catch(e => { if (id !== request) return; if (e.name === 'NotAllowedError') setPlaying(false); else failed(); });   // not allowed: the browser wants a click first, and the play button is there
}
function failed() {
  setPlaying(false);
  if (!$('audioError')) return;
  $('audioError').textContent = 'The recording did not start. Try the play button again, or read the transcript.';
  if (!showing(cur())) $('showText').click();
}
audio.onloadedmetadata = () => { if (track && !track.dur && Number.isFinite(audio.duration)) { track.dur = audio.duration; $('seek').max = track.dur; $('length').textContent = clock(Math.round(track.dur)); } };
audio.ontimeupdate = () => { if (track && playing && !audio.seeking) showTime(audio.currentTime); };
audio.onended = () => {
  if (!track) return;
  setPlaying(false); audio.currentTime = 0; showTime(0); $('cap').textContent = '';
  if (mode !== 'edit' && $('auto')?.checked && carriesOn(cur())) { go(S.i + 1); start(); }
};
/* Paused or started from a headset, a media key or a phone call. */
audio.onpause = () => { if (playing && audio.paused && !audio.ended) setPlaying(false); };
audio.onplay = () => { if (audio.paused) return; if (!track) audio.pause(); else if (!playing) setPlaying(true); };
audio.onerror = () => { if (track && audio.getAttribute('src')) failed(); };

/* ---------- beginning ---------- */
function blank(course) {
  stopAudio(); C = course; S.deck = [];
  $('hsite').textContent = course.site; $('courseName').textContent = course.title;
  stage.innerHTML = '<p class="lead">Add a slide to begin.</p>'; aside.hidden = $('controls').hidden = true;
  if ($('menu')) { $('menu').close(); $('menuList').innerHTML = ''; }
}
if (!RISE) $('progress').setAttribute('aria-label', 'Course progress');
if (IN_EDITOR) {
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== EDITOR || e.data?.type !== 'show') return;
    const {course, id, now, play} = e.data, was = mode, before = cur()?.key, y = view.scrollTop;
    mode = now === 'try' ? 'try' : 'edit';
    if (was !== mode) { S.mem.clear(); S.sound = undefined; S.begun = false; }
    if (!course.slides.length) return blank(course);
    take(course);
    S.i = Math.max(0, S.deck.findIndex(d => d.key === id));
    if (mode === 'try') { S.begun = cur().type !== 'cover'; go(S.i); if (play) start(); return; }
    const same = was === mode && before === id;
    render(same); view.scrollTop = same ? y : 0;
  });
  tell('ready');
} else if (C?.slides?.length === 0) blank(C);
else if (C) {
  take(C);
  const sound = keep.get('sound'); if (sound) { S.speed = +sound.speed || 1; if (sound.keep === false || sound.auto === false) S.keep = false; }
  const at = S.deck.findIndex(d => d.key === (lms ? lms.place() : keep.get('at:' + C.id)));
  if (C.slides && at > 0 && at < S.deck.length - 1) { if (cur().type === 'cover') S.place = at; else S.i = at; }
  render();
}
window.PLAYER = {go, S, cur, mem, get at() { return S.i; }, get course() { return C; }};
})();

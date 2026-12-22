'use strict';
/* Plays the slides described in window.COURSE.
   Nothing a person types or picks is saved or sent anywhere. */
(() => {
const C = window.COURSE;
const RISE = document.documentElement.dataset.mode === 'rise';
const $ = id => document.getElementById(id);
const stage = $('stage'), aside = $('aside'), audio = $('aud'), view = $('viewport');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const eyebrow = t => `<p class="eyebrow">${esc(t)}</p>`;
const list = (items, css = 'plain') => `<ul class="${css}">${items.map(t => `<li>${css === 'ticks' ? icon('tick') : ''}<span>${esc(t)}</span></li>`).join('')}</ul>`;
const NAMES = {goals:'In this lesson', idea:'The idea', panels:'Look closer', tabs:'Compare', steps:'Step by step', cards:'Turn each one over',
  sort:'Sort it', check:'Check your thinking', checklist:'Check your own work', reflect:'Reflect'};
const TAGS = {'affirm-extend':['good','What worked'],'normalize-reframe':['think','Another way to see it'],'compare-coach':['think','Compare'],
  'another-perspective':['think','Another perspective'],'reflective-prompt':['think','Think about'],'feed-forward':['good','Next time']};
const S = {i:0, deck:[], mem:new Map(), transcript:!!C.transcript, role:C.versions ? Object.keys(C.versions)[0] : null, sim:null};
const cur = () => S.deck[S.i];
const mem = () => { const k = cur().key + (cur().byRole ? S.role : ''); if (!S.mem.has(k)) S.mem.set(k, {}); return S.mem.get(k); };
const version = () => C.versions[S.role];

const site = C.siteFromAddress && new URLSearchParams(location.search).get('site') === 'dhs' ? 'One DHS' : C.site;
$('hsite').textContent = site;
$('courseName').textContent = C.title;
const UNIT = C.unit || 'Lesson';
if (!RISE) $('progress').setAttribute('aria-label', 'Course progress');

function build() {
  const deck = [];
  if (!RISE) deck.push({type:'title', key:'title', photo:C.photo, alt:C.alt});
  C.lessons.forEach((L, li) => {
    L.start = deck.length;
    if (L.open !== false) deck.push({type:'open', L, key:li + ':open', audio:L.audio, photo:L.photo, alt:L.alt});
    L.slides.forEach((s, k) => deck.push({photo:L.photo, alt:L.alt, ...s, L, key:li + ':' + k}));
  });
  S.deck = deck;
  if (!$('menu')) return;
  $('menuList').innerHTML = C.lessons.map((L, i) =>
    `<li><button data-go="${L.start}"><span class="menu-index">${L.n ?? i + 1}</span>${esc(L.title)}</button></li>`).join('');
}

/* ---------- pieces shared by several slides ---------- */
const photo = (d, cls) => `<div class="frame ${cls}"><img src="${esc(d.photo)}" alt="${esc(d.alt)}"></div>`;
/* Paragraphs, with lines that start with a bullet gathered into lists. */
const prose = ps => ps.map(p => p.startsWith('• ') ? `<li>${esc(p.slice(2))}</li>` : `<p>${esc(p)}</p>`).join('').replace(/(<li>.*?<\/li>)+(?=<p>|$)/g, m => `<ul class="plain">${m}</ul>`);
const more = (d, ps = d.more, label = 'Read more') => !ps?.length ? '' :
  `<div class="more"><button data-more aria-expanded="false">${label}${icon('chevron', 'chev')}</button><div class="more-text" hidden>${prose(ps)}</div></div>`;
const intro = (d, name) => eyebrow(name || d.eyebrow || NAMES[d.type]) + `<h2 tabindex="-1">${esc(d.heading)}</h2>` + (d.line ? `<p class="lead">${esc(d.line)}</p>` : '');
const callout = d => d.callout ? `<p class="callout">${esc(d.callout)}</p>` : '';
const narration = d => `<section class="narr" id="narr" ${S.transcript ? '' : 'hidden'}><h3 tabindex="-1">${icon('audio')}Transcript</h3><p>${d.audio.cues.map((q, i) => `<span data-cue="${i}">${esc(q.t)}</span>`).join(' ')}</p></section>`;
/* True when the very next slide is narrated too, so playing can carry on. */
const carriesOn = d => { const n = S.deck[S.i + 1]; return !!n?.audio && n.L === d.L; };
const player = d => `<div class="player">
  <div class="transport"><button id="play" class="primary" aria-label="Play narration">${icon('play-icon')}</button><span id="time">0:00</span>
  <input type="range" id="seek" min="0" step="0.1" value="0" aria-label="Narration position"><span id="length"></span></div>
  <div class="options">${carriesOn(d) ? `<label class="switch-label"><input type="checkbox" id="auto" ${S.keep === false ? '' : 'checked'}><span class="switch" aria-hidden="true"></span>Keep playing</label>` : `<span class="player-label">Listen to the ${d.type === 'close' ? 'closing' : 'introduction'}</span>`}
  <button id="showText" aria-expanded="${S.transcript}" aria-controls="narr">${icon('text-icon')}<span>${S.transcript ? 'Hide' : 'Show'} transcript</span></button></div></div>
  <div id="audioError" role="status"></div><div id="cap" aria-hidden="true"></div>`;
const feedback = f => Array.isArray(f) ? f.map(x => { const [css, label] = TAGS[x.style] || ['think', '']; return `<div class="fb ${css}"><b>${label}</b><p>${esc(x.text)}</p></div>`; }).join('')
  : `<div class="fb ${f.good ? 'good' : 'think'}"><b>${f.good ? 'That’s right' : 'Not quite'}</b><p>${esc(f.text)}</p></div>`;
const choices = (items, picked) => `<div class="choices">${items.map((o, j) =>
  `<button class="choice" data-choice="${j}" aria-pressed="${j === picked}"><span aria-hidden="true">${String.fromCharCode(65 + j)}</span><span>${esc(o.text)}</span></button>`).join('')}</div>`;
const mark = (n, seen) => `<span class="mark" aria-hidden="true">${seen ? icon('tick') : n}</span>`;

/* ---------- one drawing function per kind of slide ---------- */
const DRAW = {
  title: d => ({page:'title', main:eyebrow(C.eyebrow || 'Course') + `<h1 tabindex="-1">${esc(C.title)}</h1><p class="lead">${esc(C.lead)}</p><p><button class="primary" data-go="1">Begin${icon('arrow')}</button></p>`, side:photo(d, 'shape')}),
  open: d => ({page:'open', main:eyebrow(d.L.tag || `${UNIT} ${d.L.n} of ${C.count}`) + `<h1 tabindex="-1">${esc(d.L.title)}</h1>` + (d.L.lead ? `<p class="lead">${esc(d.L.lead)}</p>` : '') + (d.audio ? narration(d) : ''),
    side:photo(d, 'shape') + (d.audio ? player(d) : '')}),
  close: d => ({page:'close', main:eyebrow('Closing') + `<h1 tabindex="-1">${esc(d.heading)}</h1><p class="lead">${esc(d.line)}</p>` + more(d) + (d.audio ? narration(d) : '') +
      (d.links?.length ? `<div class="links">${d.links.map(l => `<a href="${esc(l.href)}" download>${icon('page')}${esc(l.text)}</a>`).join('')}</div>` : '') + (d.credit ? `<p class="credit">${esc(d.credit)}</p>` : ''),
    side:photo(d, 'shape') + (d.audio ? player(d) : '')}),
  talk: d => ({main:eyebrow(d.L.title) + `<h2 tabindex="-1">${esc(d.heading)}</h2>` + list(d.lines, 'lines') + narration(d), side:photo(d, '') + player(d)}),
  goals: d => ({main:intro(d) + more(d), side:`<div class="board"><h3 class="board-title">You will practice</h3>${list(d.points, 'ticks')}</div>`}),
  idea: d => ({main:intro(d) + more(d), side:d.callout ? `<div class="board quote-card">${callout(d)}</div>` : photo(d, '')}),
  panels: d => {
    const m = mem(), seen = m.seen ||= [];
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board">${d.items.map((p, i) => {
      const open = m.open === i;
      return `<div class="panel ${open ? 'open' : ''} ${seen.includes(i) ? 'seen' : ''}"><h3><button data-panel="${i}" aria-expanded="${open}" aria-controls="p${i}">${mark(i + 1, seen.includes(i))}<span>${esc(p.title)}</span>${icon('chevron', 'chev')}</button></h3><div class="panel-text" id="p${i}" ${open ? '' : 'hidden'}>${esc(p.text)}</div></div>`;
    }).join('')}</div>`};
  },
  tabs: d => {
    const at = mem().at || 0;
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board"><div class="tablist" role="tablist" aria-label="${esc(d.heading)}">${d.items.map((t, i) =>
      `<button role="tab" id="t${i}" data-tab="${i}" aria-selected="${i === at}" aria-controls="tabtext" tabindex="${i === at ? 0 : -1}">${esc(t.title)}</button>`).join('')}</div>
      <div class="card" role="tabpanel" id="tabtext" aria-labelledby="t${at}" tabindex="0">${esc(d.items[at].text)}</div></div>`};
  },
  steps: d => {
    const m = mem(), seen = m.seen ||= [], at = m.at ?? 0;
    if (!seen.includes(at) && m.at != null) seen.push(at);
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board"><ol class="path">${d.items.map((s, i) => {
      const open = i === at;
      return `<li class="${open ? 'open' : ''} ${seen.includes(i) && !open ? 'seen' : ''}">${mark(i + 1, seen.includes(i) && !open)}<button class="step-title" data-step="${i}" aria-expanded="${open}">${esc(s.title)}</button>
        ${open ? `<div class="step-body"><p>${esc(s.text)}</p>${i < d.items.length - 1 ? `<button class="outline" data-step="${i + 1}">Next step${icon('arrow')}</button>` : ''}</div>` : ''}</li>`;
    }).join('')}</ol>${d.end && at === d.items.length - 1 ? `<div class="tryit"><h3>${esc(d.end.title)}</h3><p>${esc(d.end.text)}</p></div>` : ''}</div>`};
  },
  cards: d => {
    const turned = mem().turned ||= [];
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board"><div class="flips">${d.items.map((c, i) => {
      const t = turned.includes(i);
      return `<button class="flip ${t ? 'turned' : ''}" data-flip="${i}" aria-expanded="${t}"><span class="front" aria-hidden="${t}">${esc(c.front)}${icon('turn')}</span><span class="back" aria-hidden="${!t}">${esc(c.back)}${icon('turn')}</span></button>`;
    }).join('')}</div></div>`};
  },
  sort: d => {
    const m = mem(); m.at ??= 0;
    const done = m.at >= d.items.length, piles = d.bins.map((b, j) => d.items.slice(0, m.at).filter(x => x.bin === j));
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board">
      <div class="sort-card ${done ? 'done' : ''}" ${done ? '' : 'draggable="true"'} tabindex="-1">${done ? 'All sorted.' : esc(d.items[m.at].text)}</div>
      ${done ? '' : `<p class="sort-ask" id="ask">Where does it belong?</p><div class="bins" role="group" aria-labelledby="ask">${d.bins.map((b, j) => `<button class="bin" data-bin="${j}">${esc(b)}</button>`).join('')}</div>`}
      <p class="sort-msg ${m.good ? 'good' : 'think'}">${esc(m.msg || '')}</p>
      ${m.at ? `<div class="piles">${d.bins.map((b, j) => `<div class="pile"><h3>${esc(b)}</h3><ul>${piles[j].map(x => `<li>${esc(x.text)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
      ${done ? `<p style="margin-top:1rem"><button class="outline" data-again>Sort them again</button></p>` : ''}</div>`};
  },
  checklist: d => {
    const m = mem(), on = m.on ||= [], why = m.why ||= [];
    return {main:intro(d) + callout(d) + more(d), side:`<div class="board"><ul class="selfcheck">${d.items.map((t, i) =>
      `<li><div class="check-row"><label><input type="checkbox" data-tick="${i}" ${on.includes(i) ? 'checked' : ''}><span>${esc(t.title)}</span></label>
       <button class="why" data-why="${i}" aria-expanded="${why.includes(i)}" aria-controls="w${i}" aria-label="Why this matters: ${esc(t.title)}">${icon('chevron', 'chev')}</button></div><p id="w${i}" ${why.includes(i) ? '' : 'hidden'}>${esc(t.text)}</p></li>`).join('')}</ul></div>`};
  },
  check: d => {
    const p = mem().pick, o = d.options[p], scene = d.scene?.length;
    const ask = `<h2 class="question" tabindex="-1">${esc(d.question)}</h2>` + choices(d.options, p) +
        `<div class="feedback">${o ? feedback(Array.isArray(o.feedback) ? o.feedback : {good:o.good, text:o.feedback}) + (o.good ? '' : '<p>Try another response to compare.</p>') : ''}</div>` + (o ? more(d, d.after, 'Read more about this example') : '');
    /* The situation always comes before the question, on screen and when read aloud. */
    return scene ? {side:ask, main:eyebrow(NAMES.check) + `<div class="board" id="setup" tabindex="-1">${d.setup ? `<p class="scene-setup">${esc(d.setup)}</p>` : ''}<ul class="scene">${d.scene.map(x => `<li><b>${esc(x.who)}</b><q>${esc(x.says)}</q></li>`).join('')}</ul></div>`}
      : {main:eyebrow(NAMES.check) + (d.setup ? `<p id="setup" tabindex="-1">${esc(d.setup)}</p>` : '') + ask, side:photo(d, 'check-photo')};
  },
  reflect: d => {
    const m = mem(); m.notes ||= {};
    return {main:eyebrow(NAMES.reflect) + `<h2 tabindex="-1">${esc(d.heading || 'Take a minute with these')}</h2>` + (d.line ? `<p>${esc(d.line)}</p>` : '') +
        `<fieldset><legend class="sr">Choose a question to think about</legend><div class="thoughts">${d.questions.map((q, i) =>
          `<label class="thought"><input type="radio" name="thought" value="${i}" ${m.pick === i ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div></fieldset>
         <label class="label" for="note" id="noteLabel">${noteLabel(m)}</label><p class="hint" id="noteHint">Your notes stay on this page and disappear when you close it${RISE ? ' or open another lesson' : ''}.</p>
         <textarea id="note" aria-describedby="noteHint">${esc(m.notes[m.pick ?? 'all'])}</textarea>
         <div class="note-row"><button class="outline" data-copy>${icon('copy')}Copy my notes</button><span role="status" id="copied"></span></div>` + more(d),
      side:photo(d, 'reflect-photo') + (d.callout ? `<p class="remember">${esc(d.callout)}</p>` : '') + (d.tryit ? `<div class="tryit"><h3>Try it with your own work</h3><p>${esc(d.tryit)}</p></div>` : '')};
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
  plan: d => ({main:eyebrow('Bring it into your work') + `<h2 tabindex="-1">${esc(d.heading)}</h2><p class="lead">${esc(d.line)}</p>`, side:`<div class="board"><ul class="selfcheck">${d.items.map((t, i) =>
      `<li><label><input type="checkbox" data-tick="${i}" ${(mem().on ||= []).includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label></li>`).join('')}</ul></div>`})
};
const noteLabel = m => m.pick == null ? 'Your notes (optional)' : 'Your notes on this question (optional)';

/* ---------- moving between slides ---------- */
function render() {
  stopAudio();
  const d = cur(), last = S.i === S.deck.length - 1, r = DRAW[d.type](d);
  document.body.dataset.page = r.page || d.type;
  stage.innerHTML = r.main;
  aside.innerHTML = r.side || '';
  aside.hidden = !r.side;
  if (d.audio) prepareAudio(d.audio);
  $('controls').hidden = d.type === 'title';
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
  if (last && RISE) window.parent.postMessage({type:'complete'}, '*');
}
function go(i) {
  S.i = Math.min(S.deck.length - 1, Math.max(0, i));
  say('');
  render();
  if (RISE) $('top').scrollIntoView({block:'start'}); else { view.scrollTop = 0; window.scrollTo(0, 0); }
  (document.querySelector('#setup') || document.querySelector('#slide h1,#slide h2'))?.focus({preventScroll:true});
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
  render();
  view.scrollTop = y;
  if (!RISE) window.scrollTo(0, top);
  if (focus) document.querySelector(focus)?.focus({preventScroll:true});
}

$('prev').onclick = () => go(S.i - 1);
/* Starting a chapter turns the narration on. It stays on from slide to slide until the person pauses it. */
$('next').onclick = () => {
  if (cur().type === 'open') S.sound ??= true;
  go(S.i + 1);
  if (S.sound && S.keep !== false && cur().audio) start();
};
if ($('menu')) {
  $('menuBtn').onclick = () => { pause(); $('menu').showModal(); $('menuList').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'}); };
  $('menuClose').onclick = () => $('menu').close();
  $('menuList').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { $('menu').close(); go(+b.dataset.go); } };
}
const toggle = (arr, v) => { const i = arr.indexOf(v); i < 0 ? arr.push(v) : arr.splice(i, 1); };
$('slide').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = b.dataset, m = mem(), d = cur();
  if ('go' in k) return go(+k.go);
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
    const f = document.querySelector('.feedback');
    f?.scrollIntoView({block:'nearest'});
    say(f?.innerText.replace(/\s+/g, ' ').trim());
    return;
  }
  if ('continue' in k) { const c = version().sim.decisions.find(q => q.id === S.sim.id).choices[S.sim.pick]; S.sim.path.push(c.id); S.sim.id = c.next; S.sim.pick = null; return go(S.i); }
  if ('restart' in k) { S.sim = null; return go(S.i); }
  if ('copy' in k) return copyNotes(d, m);
});
$('slide').addEventListener('input', e => {
  const t = e.target, m = mem();
  if (t.id === 'note') m.notes[m.pick ?? 'all'] = t.value;
  else if (t.name === 'thought') {
    if (m.pick == null && m.notes.all) { m.notes[+t.value] = m.notes.all; delete m.notes.all; }  // a note written first goes with the question
    m.pick = +t.value; $('note').value = m.notes[m.pick] || ''; $('noteLabel').textContent = noteLabel(m); }
  else if ('tick' in t.dataset) toggle(m.on, +t.dataset.tick);
  else if (t.id === 'role') { S.role = t.value; S.sim = null; }
  else if (t.id === 'auto') S.keep = t.checked;
});

/* Sorting: choose a category, or carry the card to it with a mouse. */
function place(j) {
  const m = mem(), d = cur(), x = d.items[m.at];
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
  const text = Object.entries(m.notes).filter(([, v]) => v?.trim()).map(([k, v]) => (k === 'all' ? '' : d.questions[k] + '\n') + v.trim()).join('\n\n');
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

document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || $('menu')?.open) return;
  const tab = e.target.closest?.('[role=tab]');
  if (tab && /^Arrow(Left|Right)$/.test(e.key)) {
    const n = cur().items.length, i = (+tab.dataset.tab + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    mem().at = i; redraw(`[data-tab="${i}"]`); return;
  }
  if (tab || e.target.matches('textarea,select,input')) return;
  if (e.key === 'ArrowRight' && !$('next').hidden && cur().type !== 'title') go(S.i + 1);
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
function prepareAudio(a) {
  track = a;
  if (audio.getAttribute('src') !== a.file) { audio.src = a.file; audio.preload = 'auto'; } else audio.currentTime = 0;
  $('seek').max = a.dur; $('length').textContent = clock(Math.round(a.dur)); showTime(0);
  $('play').onclick = () => { if (playing) { S.sound = false; pause(); } else start(); };
  $('seek').oninput = e => { audio.currentTime = +e.target.value; showTime(+e.target.value); };
  $('showText').onclick = e => { S.transcript = !S.transcript; $('narr').hidden = !S.transcript; $('showText').setAttribute('aria-expanded', S.transcript); $('showText').querySelector('span').textContent = (S.transcript ? 'Hide' : 'Show') + ' transcript';
    if (S.transcript && e.isTrusted) document.querySelector('#narr h3').focus(); };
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
  audio.play().catch(() => { if (id === request) failed(); });
}
function failed() {
  setPlaying(false);
  if (!$('audioError')) return;
  $('audioError').textContent = 'The recording did not start. Try the play button again, or read the transcript.';
  if (!S.transcript) $('showText').click();
}
audio.ontimeupdate = () => { if (track && playing && !audio.seeking) showTime(audio.currentTime); };
audio.onended = () => {
  if (!track) return;
  setPlaying(false); audio.currentTime = 0; showTime(0); $('cap').textContent = '';
  if ($('auto')?.checked && S.deck[S.i + 1]?.audio && S.deck[S.i + 1].L === cur().L) { go(S.i + 1); start(); }
};
/* Paused or started from a headset, a media key or a phone call. */
audio.onpause = () => { if (playing && audio.paused && !audio.ended) setPlaying(false); };
audio.onplay = () => { if (audio.paused) return; if (!track) audio.pause(); else if (!playing) setPlaying(true); };
audio.onerror = () => { if (track && audio.getAttribute('src')) failed(); };

build();
render();
window.PLAYER = {go, S, cur, mem};
})();

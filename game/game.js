'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const errors = [];
window.addEventListener('error', (e) => { errors.push(String(e.message || e.type)); });

/* The twelve puzzles, in the only order the room allows. A wrong move is always
   a no-op: it explains itself and changes nothing, so the room can never
   soft-lock. act() below is the single gate every input path goes through. */
const ORDER = ['screwdriver','radio','battery','uv','chart','keypad','brasskey',
               'chain','crank','prism','projection','dial'];
const STEP = {
  screwdriver: { name:'Screwdriver', mono:'SCR',
    done:'You take the <b>screwdriver</b> from the toolbox. Its tip is bright from use.',
    journal:'Took the screwdriver from the red toolbox.',
    hints:['Something in this room is screwed shut.','The radio has a back panel with four screws.',
           'Click the TOOLBOX to take the screwdriver.'] },
  radio: { name:'Radio panel', mono:'',
    done:'Four screws out. The radio\'s back panel swings open — a <b>battery</b> sits inside, still charged.',
    journal:'Opened the radio panel with the screwdriver; a charged battery inside.',
    hints:['The screwdriver wants a panel.','The RADIO bench, left of the chain.',
           'Select the Screwdriver, then click the RADIO.'] },
  battery: { name:'Battery', mono:'BAT',
    done:'You pocket the <b>battery</b>. It is warm — the radio was only pretending to be dead.',
    journal:'Took the battery from the radio.',
    hints:['Power, hiding in plain sight.','Inside the open radio panel.',
           'Click the BATTERY in the radio panel.'] },
  uv: { name:'UV torch', mono:'UV',
    done:'Battery in, switch on: the <b>UV torch</b> throws a violet cone across the room.',
    journal:'Fitted the battery into the UV torch. Violet light!',
    hints:['The battery fits something on the bench.','A torch that shines violet, on the shelf.',
           'Select the Battery, then click the UV TORCH.'] },
  chart: { name:'Tide code', mono:'',
    done:'Under violet light the tide chart blooms with four digits, written in invisible ink.',
    journal:'UV on the tide chart revealed its four-digit code.',
    hints:['Violet light reveals hidden ink.','Shine it on the paper on the wall.',
           'Select the UV torch, then click the TIDE CHART.'] },
  keypad: { name:'Safe open', mono:'',
    done:'The safe sighs open. Inside: a brass key and a folded note.',
    journal:'Keypad accepted the chart code. The safe is open.',
    hints:['Four digits, from the chart.','The KEYPAD SAFE on the left wall.',
           'Open the KEYPAD SAFE and enter the chart code.'] },
  brasskey: { name:'Brass key', mono:'KEY',
    done:'You take the <b>brass key</b> and the keeper\'s <b>note</b>: chain, winch, crank, prism, rings, wheel.',
    journal:'Took the brass key and the keeper\'s note from the safe.',
    hints:['The safe is holding something for you.','A key, and a note under it.',
           'Click the BRASS KEY inside the open safe.'] },
  chain: { name:'Chain freed', mono:'',
    done:'The brass key turns. The <b>anchor chain</b> crashes down and the winch crate springs open.',
    journal:'Brass key freed the anchor chain; the winch crate opened.',
    hints:['The brass key fits one padlock here.','Centre of the room, hanging from the lamp.',
           'Select the Brass key, then click the ANCHOR CHAIN.'] },
  crank: { name:'Crank', mono:'CRK',
    done:'From the winch crate you lift the <b>crank handle</b>, heavy and greased.',
    journal:'Took the crank handle from the winch crate.',
    hints:['The fallen chain woke the winch.','Look inside the crate it opened.',
           'Click the WINCH CRATE to take the crank.'] },
  prism: { name:'Prism', mono:'PRS',
    done:'Crank fitted, lamp housing rises — and there is the <b>prism</b>, cold and perfect. You take it.',
    journal:'Cranked the lamp housing up and took the prism.',
    hints:['The crank turns the lamp mechanism.','Up top, where the beam is born.',
           'Select the Crank, then click the LAMP housing.'] },
  projection: { name:'Window rivets', mono:'',
    done:'Prism in the slot: the beam makes the three window symbols glow. Count their rivets — one, two, three — to order the rings.',
    journal:'Prism light woke the window symbols; their rivets count the ring order.',
    hints:['The prism belongs in the beam\'s path.','The slot on the wall, right of the lamp.',
           'Select the Prism, then click the PRISM SLOT.'] },
  dial: { name:'Exit wheel', mono:'',
    done:'One rivet, two, three — the rings click home, the wheel turns, and dawn pours through the door.',
    journal:'Counted the window rivets, set the dial rings, and turned the exit wheel. Out!',
    hints:['Three rings, one remembered order.','The DIAL DOOR on the right wall.',
           'Open the DIAL DOOR, order the rings by the window rivets, then turn the wheel.'] },
};
const EARLY = {
  screwdriver:'The toolbox is already open and empty.',
  radio:'The radio hisses static. Its back panel is screwed shut.',
  battery:'No battery is visible yet.',
  uv:'The UV torch is dead without a battery.',
  chart:'The tide chart shows only waves… something is written over them, invisibly.',
  keypad:'The keypad blinks. You need the code first — the chart knows it.',
  brasskey:'The safe is shut fast.',
  chain:'The anchor chain\'s padlock is brass. It wants a brass key.',
  crank:'The winch crate is chained shut by the fallen anchor\'s weight.',
  prism:'The lamp housing will not rise by hand. It wants a crank.',
  projection:'An empty prism slot. The beam passes through, writing nothing.',
  dial:'Three rings and a wheel. Guessing would take until the tide decides for you.',
};
const ITEMS = ['screwdriver','battery','uv','brasskey','crank','prism'];
const SYMS = ['◆','▲','●','■','★'];
let CODE = '3814'; const DIAL = '◆▲●';
function newCode() { CODE = String(1000 + Math.floor(Math.random() * 9000));
  document.getElementById('chartCode').textContent = CODE; }

let step = 0, started = false, paused = false, ended = false;
let totalSec = 12 * 60, remainSec = totalSec, lastTick = 0;
let hintLevel = 0, wrongCount = 0, kpEntry = '';
let rings = [3, 4, 2];           /* ■ ★ ● — never the answer by accident */
let selected = ''; let chainSeq = 0;
const NEEDS = { radio:'screwdriver', uv:'battery', chart:'uv', chain:'brasskey', prism:'crank', projection:'prism' };
let journalLines = [];
const params = new URLSearchParams(location.search);
const shot = params.get('shot'), auto = params.get('auto');

function msg(html) { $('#msgBar').innerHTML = html; }

/* ---- WebAudio synth: tiny oscillator blips, no audio files ---- */
let actx = null;
function tone(freq, dur, type, gain, when) {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime + (when || 0);
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* audio is decoration; silence is acceptable */ }
}
const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.05),
  good:  () => { tone(523, 0.14, 'triangle', 0.09); tone(784, 0.2, 'triangle', 0.09, 0.09); },
  bad:   () => tone(140, 0.22, 'sawtooth', 0.06),
  win:   () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, i * 0.13)),
  lose:  () => [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'sine', 0.09, i * 0.2)),
};

/* ---- deterministic rain (seeded, so screenshots never change) ---- */
function makeRain(id, x0, x1, y0, y1, n, seed) {
  const g = document.getElementById(id); if (!g) return;
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  let html = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
    html += '<line class="rainLine" x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) +
            '" x2="' + (x - 5).toFixed(1) + '" y2="' + (y + 15).toFixed(1) +
            '" style="animation-delay:-' + (rnd() * 1.1).toFixed(2) + 's"/>';
  }
  g.innerHTML = html;
}
makeRain('rainL', 126, 282, 92, 220, 26, 1234567);
makeRain('rainR', 1000, 1156, 92, 220, 26, 7654321);
makeRain('rainC', 552, 728, 72, 182, 20, 2468135);

/* ---- render: every visual is a pure function of step + clock ---- */
function fmt(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}
function render() {
  const stage = $('#stage');
  stage.dataset.step = String(step);
  stage.dataset.state = ended ? (step >= 12 ? 'victory' : 'lost')
    : paused ? 'paused' : started ? 'playing' : 'veil';
  $('#timer').textContent = fmt(remainSec);
  const starN = step >= 12 ? (wrongCount <= 2 && remainSec > totalSec / 3 ? 3 : wrongCount <= 6 ? 2 : 1) : 0;
  $('#stars').textContent = '★★★'.slice(0, starN) + '☆☆☆'.slice(0, 3 - starN);
  const tide = totalSec > 0 ? Math.round(100 * (1 - remainSec / totalSec)) : 0;
  $('#tidePct').textContent = tide + '%';
  const wy = 470 - tide * 2.1;
  $('#tidePath').setAttribute('d',
    'M0 ' + wy + ' q80-14 160 0 t160 0 t160 0 t160 0 t160 0 t160 0 t160 0 t160 0 V480 H0 Z');
  $('#pips').innerHTML = ORDER.map((_, i) =>
    '<i class="' + (i < step ? 'on' : '') + '"></i>').join('');
  const held = ITEMS.filter((id) => ORDER.indexOf(id) < step);
  $('#slots').innerHTML = ITEMS.map((id) => {
    const has = held.includes(id);
    return '<button type="button" class="slot' + (has ? ' full' : '') + (selected === id ? ' sel' : '') +
      '" data-item="' + id + '" aria-pressed="' + (selected === id) + '"><span class="mono">' +
      (has ? STEP[id].mono : '·') + '</span>' + (has ? STEP[id].name : 'empty') + '</button>';
  }).join('');
  const show = (id, on, op) => { const el = document.getElementById(id);
    if (el) el.setAttribute('opacity', on ? String(op === undefined ? 1 : op) : '0'); };
  show('screwdriverSvg', step < 1);
  show('radioPanel', step < 2);
  show('battery', step === 2);
  show('uvTorch', step < 4);
  show('uvBeam', step >= 4 && step < 6, 0.5);
  show('uvDark', step >= 4 && step < 6, 0.42);
  show('uvLabel', step < 4);
  show('chartCode', step >= 5);
  show('safeDoor', step < 6);
  show('safeKey', step === 6);
  show('chainLock', step < 8);
  show('chainHang', step < 8);
  show('chainFallen', step >= 8);
  show('crankSvg', step === 8);
  show('prismSvg', step === 9);
  show('projection', step >= 11);
  show('doorLight', step >= 12);
  $('#safeLamp').setAttribute('fill', step >= 6 ? '#4dd07a' : '#e05252');
  $('#radioNeedle').setAttribute('d', step >= 2 ? 'M416 276 V294' : 'M400 276 V294');
  rings.forEach((r, i) => { $('#doorSym' + i).textContent = SYMS[r]; });
  $$('.hot').forEach((b) => {
    const id = b.dataset.act || (b.dataset.open === 'keypad' ? 'keypad' : 'dial');
    const idx = ORDER.indexOf(id);
    b.classList.toggle('done', idx < step);
    if (id === 'battery') b.style.visibility = step === 2 ? 'visible' : 'hidden';
    if (id === 'brasskey') b.style.visibility = step === 6 ? 'visible' : 'hidden';
  });
  $('#journalList').innerHTML = journalLines.map((l) => '<li>' + l + '</li>').join('');
  $('#journalEmpty').style.display = journalLines.length ? 'none' : 'block';
  $('#pauseBtn').textContent = paused ? 'Resume (P)' : 'Pause (P)';
}

/* ---- the one gate: correct next lock advances, anything else is a no-op ---- */
function act(id, payload) {
  if (ended) { msg('The room is finished with you — for now. Play again to retry.'); return false; }
  if (!started) { msg('Light the lamp first: choose a sea and press begin.'); return false; }
  if (paused) { msg('Paused. The tide is holding its breath.'); return false; }
  const idx = ORDER.indexOf(id);
  if (idx !== step) {                       /* early or repeated: explain, change nothing */
    wrongCount++; sfx.bad();
    msg(idx < step ? 'Done already. ' + STEP[id].journal : EARLY[id]);
    render(); return false;
  }
  if (NEEDS[id] && selected !== NEEDS[id]) {
    wrongCount++; sfx.bad();
    msg('Select the <b>' + STEP[NEEDS[id]].name + '</b> in your pockets first, then use it here.');
    render(); return false;
  }
  if (id === 'keypad' && payload !== CODE) {
    wrongCount++; sfx.bad(); kpEntry = ''; renderKp();
    msg('The keypad buzzes red. Wrong code — but nothing locks, nothing breaks. Try again.');
    render(); return false;
  }
  if (id === 'dial' && payload !== DIAL) {
    wrongCount++; sfx.bad();
    msg('The wheel strains and stops. The rings are not in the order of light. Nothing breaks.');
    render(); return false;
  }
  step++; hintLevel = 0;
  journalLines.push(STEP[id].journal);
  msg(STEP[id].done);
  if (id === 'brasskey' && !auto && !shot) openModal('noteModal');
  if (step >= 12) { sfx.win(); finish(true); }
  else sfx.good();
  render();
  return true;
}

function finish(won) {
  ended = true; closeModals();
  $('#endKicker').textContent = won ? 'DAWN OVER THE WATER' : 'THE TIDE WINS THIS TIME';
  $('#endTitle').textContent = won ? 'YOU ARE OUT' : 'THE ROOM FLOODS';
  $('#endText').textContent = won
    ? 'You step onto the gallery as the storm breaks. Below, the tide is already ' +
      'giving the stairs back. The lamp, faithful as ever, turns behind you.'
    : 'Water takes the last stair and the lamp room goes dark and quiet. ' +
      'The keeper\'s note, somewhere, is still dry. Try the chain again.';
  $('#endStats').textContent = 'PUZZLES ' + step + '/12 · TIME LEFT ' + fmt(remainSec) +
    ' · WRONG MOVES ' + wrongCount + ' · STARS ' + $('#stars').textContent;
  $('#endVeil').classList.add('open');
  if (!won) sfx.lose();
  render();
}

function reset(minutes) {
  newCode(); chainSeq = 0;
  step = 0; ended = false; paused = false; hintLevel = 0; wrongCount = 0;
  kpEntry = ''; rings = [3, 4, 2]; journalLines = []; selected = '';
  totalSec = (minutes || totalSec / 60) * 60; remainSec = totalSec;
  closeModals();
  $('#endVeil').classList.remove('open');
  $('#pauseVeil').classList.remove('open');
  msg('The storm has sealed the lamp room. Three locks and twelve puzzles stand between you and the dawn.');
  render();
}
function startGame() {
  started = true; reset(totalSec / 60);
  $('#startVeil').classList.remove('open');
  msg('Three locks, twelve puzzles. Start with what a keeper would reach for first. <b>Hint (H)</b> if the sea is loud.');
  sfx.click(); render();
}

/* ---- modals: keypad + dial close-ups, note ---- */
function openModal(id) { closeModals(); $('#' + id).classList.add('open'); }
function closeModals() { $$('.modal').forEach((m) => m.classList.remove('open')); }
function renderKp() {
  $('#kpDisplay').textContent = (kpEntry + '····').slice(0, 4);
}
$('#kpGrid').innerHTML =
  ['1','2','3','4','5','6','7','8','9','C','0','ENTER'].map((k) =>
    '<button type="button" class="kpKey' + (k.length > 1 || k === 'C' ? ' act' : '') +
    '" data-kp="' + k + '">' + (k === 'C' ? 'CLEAR' : k) + '</button>').join('');
$('#kpGrid').addEventListener('click', (e) => {
  const k = e.target.dataset && e.target.dataset.kp; if (!k) return;
  kpPress(k);
});
function kpPress(k) {
  if (k === 'C') { kpEntry = ''; sfx.click(); }
  else if (k === 'ENTER') { if (act('keypad', kpEntry)) { kpEntry = ''; closeModals(); if (document.activeElement) document.activeElement.blur(); } }
  else if (kpEntry.length < 4) { kpEntry += k; tone(500 + Number(k) * 40, 0.06, 'triangle', 0.05); }
  renderKp();
}
$$('.ring').forEach((b) => b.addEventListener('click', () => {
  const i = Number(b.dataset.ring);
  rings[i] = (rings[i] + 1) % SYMS.length;
  b.textContent = SYMS[rings[i]]; sfx.click(); render();
}));
$('#wheelBtn').addEventListener('click', () => {
  if (act('dial', rings.map((r) => SYMS[r]).join(''))) closeModals();
});
$$('[data-chain]').forEach((b) => b.addEventListener('click', () => {
  const want = ['turn','lift','drop'][chainSeq];
  if (b.dataset.chain !== want) { chainSeq = 0; wrongCount++; sfx.bad();
    msg('The chain clanks and settles. Order matters: turn, lift, drop. Nothing breaks.'); render(); return; }
  chainSeq++; sfx.click();
  if (chainSeq >= 3) { chainSeq = 0; closeModals(); act('chain'); }
  else msg('Click. ' + (3 - chainSeq) + ' move(s) left on the chain.');
}));
$$('[data-close]').forEach((b) => b.addEventListener('click', () => { closeModals(); sfx.click(); }));

/* ---- room hotspots + HUD controls ---- */
$$('.hot').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.open === 'keypad') { kpEntry = ''; renderKp(); openModal('keypadModal'); sfx.click(); }
  else if (b.dataset.open === 'dial') {
    $$('.ring').forEach((r, i) => { r.textContent = SYMS[rings[i]]; });
    openModal('dialModal'); sfx.click();
  } else if (b.dataset.act === 'chain' && step === 7 && selected === 'brasskey') {
    chainSeq = 0; openModal('chainModal'); sfx.click();
  } else act(b.dataset.act);
}));
$('#slots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-item]'); if (!b) return;
  const id = b.dataset.item;
  if (ORDER.indexOf(id) >= step) { msg('That pocket is empty.'); return; }
  selected = selected === id ? '' : id;
  msg(selected ? 'Holding the <b>' + STEP[id].name + '</b>. Now use it on the room.' : 'You put it back in your pocket.');
  sfx.click(); render();
});
$('#diffRow').addEventListener('click', (e) => {
  const b = e.target.closest('.diff'); if (!b) return;
  $$('.diff').forEach((d) => d.classList.toggle('sel', d === b));
  totalSec = remainSec = Number(b.dataset.min) * 60; sfx.click(); render();
});
$('#startBtn').addEventListener('click', startGame);
$('#againBtn').addEventListener('click', () => { started = true; reset(); $('#startVeil').classList.remove('open'); render(); });
$('#restartBtn').addEventListener('click', () => { if (started) { reset(); msg('Again, from the first lock. The tide resets with you.'); } });
function setPause(on) {
  if (!started || ended) return;
  paused = on; $('#pauseVeil').classList.toggle('open', on); render();
}
$('#pauseBtn').addEventListener('click', () => setPause(!paused));
$('#resumeBtn').addEventListener('click', () => setPause(false));
$('#journalBtn').addEventListener('click', () => { $('#journal').classList.toggle('open'); sfx.click(); });
function giveHint() {
  if (!started || ended) { msg('Begin first — then hints will find you.'); return; }
  hintLevel = Math.min(3, hintLevel + 1);
  msg('<b>Hint ' + hintLevel + '/3:</b> ' + STEP[ORDER[step]].hints[hintLevel - 1]);
  sfx.click();
}
$('#hintBtn').addEventListener('click', giveHint);
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape') { closeModals(); return; }
  if ($('#keypadModal').classList.contains('open')) {
    if (/^[0-9]$/.test(k)) { e.preventDefault(); kpPress(k); }
    else if (k === 'enter' || k === ' ') {
      e.preventDefault();
      const focused = document.activeElement && document.activeElement.dataset
        ? document.activeElement.dataset.kp : '';
      kpPress(focused || 'ENTER');
    }
    else if (k === 'backspace') { e.preventDefault(); kpPress('C'); }
    return;
  }
  if (k === 'h') giveHint();
  else if (k === 'j') $('#journal').classList.toggle('open');
  else if (k === 'p') setPause(!paused);
  else if (k === 'r' && started) { reset(); msg('Again, from the first lock.'); }
});

/* ---- clock: the tide is the timer ---- */
setInterval(() => {
  const now = performance.now();
  const dt = lastTick ? (now - lastTick) / 1000 : 0;
  lastTick = now;
  if (!started || paused || ended || shot || auto) return;
  remainSec -= dt;
  if (remainSec <= 0) { remainSec = 0; finish(false); }
  render();
}, 200);

/* ---- fit the 1280x480 stage to any window ---- */
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 800);
  $('#stage').style.transform = 'scale(' + s + ')';
}
addEventListener('resize', fit); fit();
$$('.hot').forEach((b) => { const t = parseFloat(b.style.top), h = parseFloat(b.style.height);
  b.style.top = (t * 800 / 480) + 'px'; b.style.height = (h * 800 / 480) + 'px'; });

/* ---- deterministic screenshot poses: ?shot=cover|uv|prisma|victory ---- */
function pose(n, remain, journalUpTo) {
  started = true; step = n; totalSec = 600; remainSec = remain;
  journalLines = ORDER.slice(0, journalUpTo === undefined ? n : journalUpTo)
    .map((id) => STEP[id].journal);
  $('#startVeil').classList.remove('open');
  render();
}
if (shot) {
  document.body.classList.add('shot');
  if (shot === 'cover') {
    pose(7, 450); selected = 'brasskey'; render();
    msg(STEP.brasskey.done);
  }
  else if (shot === 'uv') {
    pose(5, 540); selected = 'uv'; render();
    msg(STEP.chart.done);
  } else if (shot === 'prisma') {
    pose(11, 360); rings = [0, 1, 2];
    $$('.ring').forEach((r, i) => { r.textContent = SYMS[rings[i]]; });
    openModal('dialModal'); render();
    msg(STEP.projection.done);
  } else if (shot === 'victory') {
    pose(12, 420); rings = [0, 1, 2];
    msg(STEP.dial.done); finish(true);
  }
}

/* ---- autotest: ?auto=win|lose|wrong|bfs drives the real act() gate ---- */
function doAct(id, payload) {
  if (NEEDS[id]) selected = NEEDS[id];
  if (id === 'keypad') return act('keypad', payload === undefined ? CODE : payload);
  if (id === 'dial') return act('dial', payload === undefined ? DIAL : payload);
  return act(id);
}
function solve() { for (const id of ORDER) doAct(id); }
function reportAuto(kind, extra) {
  const el = $('#autotest');
  el.style.display = 'block';
  el.textContent = 'AUTOTEST ' + kind + ' steps=' + step + '/12 state=' +
    $('#stage').dataset.state + ' wrong=' + wrongCount +
    ' errors=' + errors.length + (extra ? ' ' + extra : '');
  document.title = el.textContent;
}
if (auto) {
  started = true; $('#startVeil').classList.remove('open');
  reset(10); started = true;
  if (auto === 'win') { solve(); reportAuto('win'); }
  else if (auto === 'lose') {
    doAct('screwdriver'); doAct('radio');
    remainSec = 0; finish(false); reportAuto('lose');
  } else if (auto === 'wrong') {
    const before = step;
    act('chain'); act('chart'); act('dial', DIAL); act('prism');   /* all early: no-ops */
    const earlyHeld = step === before;
    for (const id of ORDER.slice(0, 5)) doAct(id);
    const atSafe = step;
    act('keypad', '0000'); act('keypad', '123');                    /* wrong codes: no-ops */
    const safeHeld = step === atSafe;
    act('keypad', CODE);
    for (const id of ORDER.slice(6, 11)) doAct(id);
    const atDoor = step;
    act('dial', '●▲◆'); act('dial', '■■■');                         /* wrong rings: no-ops */
    const doorHeld = step === atDoor;
    rings = [0, 1, 2]; act('dial', DIAL);
    reportAuto('wrong', 'noop=' + (earlyHeld && safeHeld && doorHeld ? 'held' : 'BROKEN'));
  } else if (auto === 'keyboard') {
    /* Drive the real DOM: pocket selection, hotspot clicks, Tab-focus +
       Enter keydown on each keypad key, then the dial rings and wheel. */
    const click = (sel) => document.querySelector(sel).click();
    const pressEnterOn = (sel) => { const el = document.querySelector(sel);
      el.focus(); el.dispatchEvent(new KeyboardEvent('keydown',
        { key: 'Enter', bubbles: true, cancelable: true })); };
    click('[data-act="screwdriver"]');
    click('[data-act="radio"]');              /* no selection: must not advance */
    const heldNoSelect = step === 1;
    click('[data-item="screwdriver"]'); click('[data-act="radio"]');
    click('[data-act="battery"]');
    click('[data-item="battery"]'); click('[data-act="uv"]');
    click('[data-item="uv"]'); click('[data-act="chart"]');
    click('[data-open="keypad"]');
    for (const d of CODE) pressEnterOn('[data-kp="' + d + '"]');
    const displayOk = $('#kpDisplay').textContent === CODE;
    pressEnterOn('[data-kp="ENTER"]');
    const modalClosed = !$('#keypadModal').classList.contains('open');
    click('[data-act="brasskey"]'); closeModals();
    click('[data-item="brasskey"]'); click('[data-act="chain"]');
    click('[data-chain="turn"]'); click('[data-chain="lift"]'); click('[data-chain="drop"]');
    click('[data-act="crank"]');
    click('[data-item="crank"]'); click('[data-act="prism"]');
    click('[data-item="prism"]'); click('[data-act="projection"]');
    click('[data-open="dial"]');
    click('[data-ring="0"]'); click('[data-ring="0"]'); click('[data-ring="1"]'); click('[data-ring="1"]');
    click('#wheelBtn');
    reportAuto('keyboard', 'heldNoSelect=' + heldNoSelect + ' displayOk=' + displayOk +
      ' modalClosed=' + modalClosed);
  } else if (auto === 'bfs') {
    /* BFS driving the real act() gate: snapshot state, try every action
       (correct, wrong payload, every pocket selection), restore. */
    const snap = () => ({ step, selected, wrongCount, ended,
      journalLines: journalLines.slice(), rings: rings.slice() });
    const restore = (t) => { step = t.step; selected = t.selected;
      wrongCount = t.wrongCount; ended = t.ended;
      journalLines = t.journalLines.slice(); rings = t.rings.slice(); };
    const keyOf = (t) => t.step + '|' + t.selected;
    const start = snap();
    const seen = new Map([[keyOf(start), start]]), queue = [start];
    let deadEnds = 0, transitions = 0;
    while (queue.length) {
      const cur = queue.shift();
      let canProgress = false;
      const tries = [];
      for (const id of ORDER) tries.push(() => doAct(id));
      tries.push(() => doAct('keypad', '0000'));
      tries.push(() => doAct('dial', '■■■'));
      for (const id of ITEMS) tries.push(() => { selected = id; });
      tries.push(() => { selected = ''; });
      for (const run of tries) {
        restore(cur); run(); transitions++;
        const next = snap();
        if (next.step > cur.step) canProgress = true;
        if (!seen.has(keyOf(next))) { seen.set(keyOf(next), next); queue.push(next); }
      }
      if (cur.step < 12 && !canProgress) deadEnds++;
    }
    const victory = Array.from(seen.values()).some((t) => t.step >= 12);
    restore(start); render();
    reportAuto('bfs', 'states=' + seen.size + ' transitions=' + transitions +
      ' victory=' + (victory ? 'yes' : 'no') + ' softlocks=' + deadEnds);
  }
}
render();
window.__tidevault = { act, ORDER, get step() { return step; }, get selected() { return selected; },
  get state() { return $('#stage').dataset.state; }, errors };

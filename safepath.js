(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const W = 28, H = 18, S = 20;
  const cv = $('spCanvas'), cx = cv.getContext('2d');
  cv.width = W * S; cv.height = H * S;

  // 0 floor, 1 wall, 2 stairs, 3 ramp, 4 exit, 5 fire, 6 debris
  const FLOOR = 0, WALL = 1, STAIRS = 2, RAMP = 3, EXIT = 4, FIRE = 5, DEBRIS = 6;
  const NAMES = { wheel: 'Wheelchair', visual: 'Visual', hearing: 'Hearing', elderly: 'Elderly', none: 'General' };
  const LABELS = [['LECTURE HALL A', 2, 3], ['CONF. ROOM', 11, 7], ['HALL B', 2, 14], ['LAB', 20, 3], ['LIBRARY', 20, 15]];

  let g, agents, tool = 'fire', timer = null, tick = 0;
  let spread = false, strobe = false, tts = true, reroutes = 0, running = false;

  // flash overlay (created by JS)
  const fl = document.createElement('div');
  fl.id = 'spStrobeFlash';
  document.body.appendChild(fl);

  // ---------- MAP ----------
  function base() {
    g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) =>
      (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? WALL : FLOOR));
    for (let y = 1; y < H - 1; y++) {
      if (![4, 5, 10, 11, 13].includes(y)) g[y][9] = WALL;
      if (![4, 5, 13].includes(y)) g[y][18] = WALL;
    }
    for (let x = 1; x < W - 1; x++) if (![4, 14, 22].includes(x)) g[9][x] = WALL;
    g[10][9] = STAIRS; g[11][9] = STAIRS; g[13][18] = STAIRS; g[9][14] = STAIRS;
    [[4, 9], [5, 9], [4, 18], [5, 18], [9, 4], [9, 22]].forEach(([y, x]) => g[y][x] = RAMP);
    g[10][0] = EXIT; g[H - 1][14] = EXIT; g[5][W - 1] = EXIT; g[0][14] = EXIT;
  }
  function spawn() {
    agents = [
      { id: 1, x: 20, y: 13, path: [], done: false, dead: false, c: '#38bdf8', prof: $('person1').value, dash: [] },
      { id: 2, x: 2, y: 10, path: [], done: false, dead: false, c: '#facc15', prof: $('person2').value, dash: [6, 4] }
    ];
  }

  // ---------- A* ----------
  const ok = (a, x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const c = g[y][x];
    if (c === WALL || c === FIRE || c === DEBRIS) return false;
    if (c === STAIRS && a.prof === 'wheel') return false;
    return true;
  };
  const cost = (a, x, y) => g[y][x] === STAIRS ? (a.prof === 'elderly' ? 6 : 3) : 1;

  function astar(a, gx, gy) {
    const key = (x, y) => y * W + x, open = [[0, a.x, a.y]], gs = { [key(a.x, a.y)]: 0 }, from = {};
    while (open.length) {
      open.sort((p, q) => p[0] - q[0]);
      const [, x, y] = open.shift();
      if (x === gx && y === gy) {
        const p = []; let k = key(x, y);
        while (k !== key(a.x, a.y)) { p.unshift([k % W, (k / W) | 0]); k = from[k]; }
        return p;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!ok(a, nx, ny)) continue;
        const ng = gs[key(x, y)] + cost(a, nx, ny);
        if (gs[key(nx, ny)] === undefined || ng < gs[key(nx, ny)]) {
          gs[key(nx, ny)] = ng; from[key(nx, ny)] = key(x, y);
          open.push([ng + Math.abs(nx - gx) + Math.abs(ny - gy), nx, ny]);
        }
      }
    }
    return null;
  }
  function exits() { const e = []; g.forEach((r, y) => r.forEach((c, x) => c === EXIT && e.push([x, y]))); return e; }
  function exitName(x, y) {
    if (x === 0) return 'West Stairwell Exit';
    if (y === H - 1) return 'South Accessible Exit';
    if (x === W - 1) return 'East Exit';
    if (y === 0) return 'North Exit';
    return 'Interior Exit';
  }
  function route(a) {
    let best = null, bx = null;
    for (const [x, y] of exits()) {
      const p = astar(a, x, y);
      if (p && (!best || p.length < best.length)) { best = p; bx = [x, y]; }
    }
    a.path = best || []; a.exit = bx;
    return !!best;
  }

  // ---------- VOICE / STROBE / LOG ----------
  function flash() {
    let n = 0;
    const i = setInterval(() => { fl.style.opacity = n % 2 ? 0 : 0.6; if (++n > 5) { clearInterval(i); fl.style.opacity = 0; } }, 120);
  }
  function say(t, a) {
    $('spSay').textContent = '"' + t + '"';
    $('assistantMessage').textContent = t;
    if (strobe || (a && a.prof === 'hearing') || (!a && agents.some(x => x.prof === 'hearing'))) flash();
    if (tts && (!a || a.prof !== 'hearing') && 'speechSynthesis' in window) {
      speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t));
    }
  }
  function log(t) {
    const l = $('spLog');
    l.innerHTML += '[' + new Date().toLocaleTimeString() + '] ' + t + '<br>';
    l.scrollTop = 1e9;
  }
  function setStatus(cls, text) { const s = $('emergencyStatus'); s.className = 'emergency-status ' + cls; s.textContent = text; }
  function dirWord(a) {
    const p = a.path; if (!p.length) return '';
    const dx = p[0][0] - a.x, dy = p[0][1] - a.y;
    return dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north';
  }

  // ---------- SIMULATION ----------
  function step() {
    tick++;
    if (spread && tick % 4 === 0) {
      const nf = [];
      g.forEach((r, y) => r.forEach((c, x) => {
        if (c === FIRE) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && (g[ny][nx] === FLOOR || g[ny][nx] === RAMP) && Math.random() < 0.25) nf.push([nx, ny]);
        });
      }));
      nf.forEach(([x, y]) => g[y][x] = FIRE);
      if (nf.length) log('Fire spread to ' + nf.length + ' tiles');
    }
    agents.forEach(a => {
      if (a.done) return;
      const blocked = a.path.some(([x, y]) => !ok(a, x, y) && g[y][x] !== EXIT);
      if (blocked || !a.path.length) {
        const had = a.path.length;
        if (route(a)) { if (blocked) { reroutes++; log('P' + a.id + ' rerouted'); say('Person ' + a.id + ', route blocked. Rerouting.', a); } }
        else if (had || blocked) { log('P' + a.id + ' TRAPPED'); say('Person ' + a.id + ', no safe route available.', a); }
      }
      if (g[a.y][a.x] === FIRE) { a.done = true; a.dead = true; log('P' + a.id + ' caught by fire'); return; }
      if (a.prof === 'elderly' && tick % 2) return;
      const nx = a.path[0]; if (!nx) return;
      const d = dirWord(a);
      if (a.prof === 'visual' && d !== a.lastDir) say('Person ' + a.id + ', head ' + d + '.', a);
      a.lastDir = d;
      a.x = nx[0]; a.y = nx[1]; a.path.shift();
      if (g[a.y][a.x] === EXIT) {
        a.done = true; a.t = Math.round(tick * $('spSpeed').value / 1000);
        log('P' + a.id + ' reached ' + exitName(a.x, a.y) + ' in ' + a.t + 's');
        say('Person ' + a.id + ' is safe.', a);
      }
    });
    draw();
    if (agents.every(a => a.done)) { stop(); say('Evacuation complete.'); }
  }

  // ---------- DRAW ----------
  function draw() {
    const col = ['#0b1224', '#1e293b', '#5b4421', '#0e7490', '#10b981', '#e11d48', '#64748b'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      cx.fillStyle = col[g[y][x]]; cx.fillRect(x * S, y * S, S - 1, S - 1);
      if (g[y][x] === EXIT) { cx.fillStyle = '#000'; cx.font = 'bold 9px sans-serif'; cx.fillText('EXIT', x * S + 1, y * S + 13); }
    }
    cx.fillStyle = 'rgba(148,163,184,.55)'; cx.font = '10px sans-serif';
    LABELS.forEach(([t, x, y]) => cx.fillText(t, x * S, y * S));
    agents.forEach(a => {
      cx.strokeStyle = a.c; cx.lineWidth = 3; cx.setLineDash(a.dash);
      cx.beginPath(); cx.moveTo(a.x * S + S / 2, a.y * S + S / 2);
      a.path.forEach(([x, y]) => cx.lineTo(x * S + S / 2, y * S + S / 2));
      cx.stroke(); cx.setLineDash([]);
      cx.fillStyle = a.dead ? '#888' : a.c;
      cx.beginPath(); cx.arc(a.x * S + S / 2, a.y * S + S / 2, S / 2.2, 0, 7); cx.fill();
      cx.fillStyle = '#000'; cx.font = 'bold 10px sans-serif'; cx.fillText('P' + a.id, a.x * S + 3, a.y * S + 14);
    });
    agents.forEach(a => {
      const ex = a.exit ? exitName(a.exit[0], a.exit[1]) : 'NO ROUTE';
      $('spPos' + a.id).textContent = '(' + a.x + ', ' + a.y + ')';
      $('exit' + a.id).textContent = ex;
      $('route' + a.id).textContent = a.dead ? 'BURNED' : a.done ? 'SAFE' : a.path.length ? 'ROUTE READY' : 'NO ROUTE';
      $('spT' + a.id).innerHTML = 'PERSON ' + a.id + ' — ' + (a.dead ? '☠ burned' : a.done ? '✔ safe in ' + (a.t || 0) + 's' : a.path.length + ' steps') +
        '<br>' + (a.prof === 'wheel' ? 'Step-Free Route' : 'To ' + ex) + '<br>Profile: ' + NAMES[a.prof].toUpperCase();
    });
    $('spRR').textContent = reroutes;
    $('spExits').textContent = exits().length;
    $('spTimer').textContent = '⏱ ' + Math.round(tick * $('spSpeed').value / 1000) + 's';
  }

  // ---------- CONTROLS ----------
  function stop() { clearInterval(timer); running = false; $('spStart').textContent = '▶ Start Evacuation'; }
  function begin() {
    tick = 0;
    agents.forEach(a => { a.done = false; a.dead = false; a.lastDir = null; route(a); });
    agents.forEach(a => { if (!a.path.length) log('P' + a.id + ': no route'); });
    say('Evacuation started.');
    timer = setInterval(step, +$('spSpeed').value); running = true;
    $('spStart').textContent = '⏸ Pause'; draw();
  }
  function rerouteAll() { agents.forEach(route); draw(); }

  $('spStart').onclick = () => running ? stop() : begin();
  $('spSpawn').onclick = () => { stop(); spawn(); rerouteAll(); log('Evacuees respawned'); };
  $('spReset').onclick = () => { stop(); base(); spawn(); reroutes = 0; tick = 0; rerouteAll(); setStatus('', '🟢 SYSTEM NORMAL — NO EMERGENCY'); log('Map reset'); };
  $('spClear').onclick = () => { g = g.map(r => r.map(c => (c === FIRE || c === DEBRIS) ? FLOOR : c)); rerouteAll(); log('Fire & debris cleared'); };
  $('spSpeed').onchange = () => { if (running) { clearInterval(timer); timer = setInterval(step, +$('spSpeed').value); } };
  $('spStrobeBtn').onclick = e => { strobe = !strobe; e.target.textContent = strobe ? 'ON' : 'OFF'; };
  $('spTtsBtn').onclick = e => { tts = !tts; e.target.textContent = tts ? 'ON' : 'OFF'; };
  $('spTest').onclick = () => say('Voice guidance test. Head west.');
  $('spSpreadBtn').onclick = e => { spread = !spread; e.target.textContent = spread ? 'ON' : 'OFF'; };
  $('person1').onchange = $('person2').onchange = () => {
    agents[0].prof = $('person1').value; agents[1].prof = $('person2').value; rerouteAll();
  };
  $('speakBtn').onclick = () => {
    const parts = agents.map(a => a.dead ? 'Person ' + a.id + ' is down.' :
      a.done ? 'Person ' + a.id + ' is safe.' :
      'Person ' + a.id + ', head ' + (dirWord(a) || 'to the nearest exit') + '. ' + a.path.length + ' steps to ' + (a.exit ? exitName(a.exit[0], a.exit[1]) : 'exit') + '.');
    say(parts.join(' '));
  };

  // Emergency buttons
  $('fireBtn').onclick = () => {
    const cells = [];
    g.forEach((r, y) => r.forEach((c, x) => { if (c === FLOOR && x > 5 && x < 22 && y > 2 && y < 16) cells.push([x, y]); }));
    const [x, y] = cells[Math.floor(Math.random() * cells.length)];
    g[y][x] = FIRE; spread = true; $('spSpreadBtn').textContent = 'ON';
    setStatus('danger', '🔥 FIRE ALARM — EVACUATE NOW');
    log('Fire alarm triggered at (' + x + ',' + y + ')');
    say('Fire alarm. Evacuate now.');
    if (running) rerouteAll(); else begin();
  };
  $('earthquakeBtn').onclick = () => {
    let n = 0;
    while (n < 10) {
      const x = 1 + Math.floor(Math.random() * (W - 2)), y = 1 + Math.floor(Math.random() * (H - 2));
      if ((g[y][x] === FLOOR || g[y][x] === RAMP) && !agents.some(a => a.x === x && a.y === y)) { g[y][x] = DEBRIS; n++; }
    }
    setStatus('warning', '⚡ EARTHQUAKE — ROUTES BLOCKED, FOLLOW ALTERNATE EXITS');
    log('Earthquake: 10 debris barriers created');
    say('Earthquake. Drop, cover and move to the nearest safe exit.');
    if (running) rerouteAll(); else begin();
  };
  $('clearBtn').onclick = () => {
    spread = false; $('spSpreadBtn').textContent = 'OFF';
    g = g.map(r => r.map(c => (c === FIRE || c === DEBRIS) ? FLOOR : c));
    stop(); rerouteAll(); setStatus('', '🟢 SYSTEM NORMAL — NO EMERGENCY'); say('All clear.');
  };

  // Map tools
  [['p1', 'Place Person 1'], ['p2', 'Place Person 2'], ['fire', 'Add / Remove Fire'], ['exit', 'Toggle Exit'], ['debris', 'Block / Debris']]
    .forEach(([k, l]) => {
      const b = document.createElement('button');
      b.textContent = l; b.dataset.k = k; if (k === tool) b.classList.add('sp-tool-on');
      b.onclick = () => {
        tool = k;
        document.querySelectorAll('#spTools button').forEach(x => x.classList.toggle('sp-tool-on', x.dataset.k === k));
      };
      $('spTools').appendChild(b);
    });

  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (tool === 'p1' || tool === 'p2') {
      const a = agents[tool === 'p1' ? 0 : 1];
      if (ok(a, x, y)) { a.x = x; a.y = y; a.done = false; a.dead = false; route(a); log(tool.toUpperCase() + ' moved to (' + x + ',' + y + ')'); }
    } else if (tool === 'fire') {
      if (g[y][x] === FIRE) g[y][x] = FLOOR;
      else if ([FLOOR, RAMP, STAIRS].includes(g[y][x])) g[y][x] = FIRE;
      log('Fire toggled (' + x + ',' + y + ')');
    } else if (tool === 'debris') {
      if (g[y][x] === DEBRIS) g[y][x] = FLOOR;
      else if (g[y][x] === FLOOR || g[y][x] === RAMP) g[y][x] = DEBRIS;
      log('Debris toggled (' + x + ',' + y + ')');
    } else if (tool === 'exit') {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      if (g[y][x] === EXIT) g[y][x] = edge ? WALL : FLOOR;
      else if (edge || g[y][x] === FLOOR) g[y][x] = EXIT;
      log('Exit toggled (' + x + ',' + y + ')');
    }
    if (!running) agents.forEach(route);
    draw();
  });

  // ---------- START ----------
  base(); spawn(); agents.forEach(route); draw();
  log('SafePath Dual-Evacuee Simulator ready. Select any map tool to edit P1, P2, Fire, or Exits.');
})();

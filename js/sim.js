/* SAADAXA digital twin — live system simulation.
   One state object (S) drives the mission map, the server twin, the app twin and the infrastructure diagram,
   so all three twins are connected: a packet the drone sends is the packet the server counts and the app plots. */
window.SAX = window.SAX || {};
(function () {
  const P = SAX.P, $ = id => document.getElementById(id);
  const WX = 420, WY = 280;                    // world size, metres
  const HOME = { x: 18, y: 140 };              // launch point = field ground server + LoRa ground node
  const SITES = { flood: [9.594, 76.522], earthquake: [23.252, 69.669], wildfire: [30.068, 78.968], tsunami: [10.766, 79.842], volcano: [12.278, 93.858], landslide: [11.488, 76.142] };
  const SITE_NAME = { flood: 'Kuttanad-type floodplain (example)', earthquake: 'Bhuj-type town (example)', wildfire: 'Uttarakhand-type forest (example)', tsunami: 'Nagapattinam-type coast (example)', volcano: 'Barren Island-type slope (example)', landslide: 'Wayanad-type valley (example)' };

  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const VROUTE = [[[20, 140], [120, 125], [180, 210], [280, 250]], [[150, 270], [110, 160], [140, 90], [120, 5]]];   // evacuation routes (volcano)
  const S = SAX.S = { scen: 'flood', gps: true, wifi: true, lora: true, speed: 8, payload: 200, running: true, altSet: null, night: false, windX: 0, maxThrust: 1.9 };
  const ALT = () => S.altSet || SAX.SCEN[S.scen].alt;
  const linkW = SAX.linkW = () => S.link === 'wifi' && S.rssi > -90 && !(S.piDown > 0);

  /* ---------------- terrain painters (procedural, seeded) ---------------- */
  const terrain = document.createElement('canvas'); terrain.width = WX * 2; terrain.height = WY * 2;
  let features = {};
  function paint(key) {
    const c = terrain.getContext('2d'), k = 2; seed = { flood: 11, earthquake: 23, wildfire: 37, tsunami: 41, volcano: 53, landslide: 67 }[key];
    c.setTransform(k, 0, 0, k, 0, 0); features = { houses: [], hot: [], roads: [], water: null, fire: null };
    const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (key === 'flood' || key === 'tsunami') {
      c.fillStyle = key === 'flood' ? '#3f5a4a' : '#c8b88a'; c.fillRect(0, 0, WX, WY);
      if (key === 'flood') { c.fillStyle = '#4e7c96'; c.fillRect(50, 0, WX, WY); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(160,200,220,${0.05 + rnd() * 0.08})`; c.fillRect(50 + rnd() * WX, rnd() * WY, 8 + rnd() * 20, 1); } }
      else { c.fillStyle = '#2e6f8c'; c.beginPath(); c.moveTo(WX, 0); c.lineTo(WX, WY); for (let y = WY; y >= 0; y -= 10) c.lineTo(300 + Math.sin(y / 30) * 18, y); c.fill(); c.fillStyle = '#5b8f6a'; c.fillRect(0, 0, 70, WY); }
      for (let i = 0; i < (key === 'flood' ? 34 : 22); i++) { const x = 70 + rnd() * (key === 'flood' ? 320 : 210), y = 15 + rnd() * 250, w = 8 + rnd() * 8; c.fillStyle = key === 'flood' ? '#8a5a44' : '#7e7468'; c.fillRect(x, y, w, w * 0.8); features.houses.push({ x: x + w / 2, y: y + w * 0.4 }); }
      for (let i = 0; i < 40; i++) blob(60 + rnd() * 330, rnd() * WY, 2 + rnd() * 4, key === 'flood' ? '#2f5a3a' : '#6b5a44');
      features.water = true;
    } else if (key === 'earthquake') {
      c.fillStyle = '#6b6862'; c.fillRect(0, 0, WX, WY);
      for (let gx = 60; gx < WX; gx += 46) for (let gy = 14; gy < WY; gy += 46) { const dmg = rnd(); c.fillStyle = dmg > 0.55 ? '#8f8577' : '#9b9891'; c.fillRect(gx, gy, 34, 34); if (dmg > 0.55) { for (let i = 0; i < 14; i++) blob(gx + rnd() * 34, gy + rnd() * 34, 1 + rnd() * 3, '#5f5850'); } features.houses.push({ x: gx + 17, y: gy + 17, dmg: dmg > 0.55 }); }
      c.fillStyle = '#4b4945'; for (let gx = 54; gx < WX; gx += 46) c.fillRect(gx, 0, 6, WY); for (let gy = 8; gy < WY; gy += 46) c.fillRect(0, gy, WX, 6);
    } else if (key === 'wildfire') {
      c.fillStyle = '#35502f'; c.fillRect(0, 0, WX, WY);
      for (let i = 0; i < 900; i++) blob(rnd() * WX, rnd() * WY, 2 + rnd() * 4, rnd() > 0.5 ? '#2a4426' : '#3f5c35');
      features.fire = { x: 300, y: 150, r: 70 };
      const gr = c.createRadialGradient(300, 150, 10, 300, 150, 95); gr.addColorStop(0, '#1c1a18'); gr.addColorStop(0.7, '#2b2622'); gr.addColorStop(1, 'rgba(43,38,34,0)'); c.fillStyle = gr; c.fillRect(180, 30, 240, 240);
      for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, rr = 62 + rnd() * 16; const h = { x: 300 + Math.cos(a) * rr, y: 150 + Math.sin(a) * rr, T: 300 + rnd() * 300 }; features.hot.push(h); blob(h.x, h.y, 5, '#ff7a1a'); blob(h.x, h.y, 2.5, '#ffd36a'); }
      for (let i = 0; i < 6; i++) { const h = { x: 90 + rnd() * 160, y: 20 + rnd() * 240, T: 55 + rnd() * 10, sun: true }; features.hot.push(h); blob(h.x, h.y, 6, '#6a6a48'); }
      c.strokeStyle = '#8b7a5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 230); c.bezierCurveTo(140, 210, 200, 260, WX, 250); c.stroke();
    } else if (key === 'volcano') {
      c.fillStyle = '#3a3532'; c.fillRect(0, 0, WX, WY);
      for (let i = 0; i < 500; i++) blob(rnd() * WX, rnd() * WY, 1 + rnd() * 3, rnd() > 0.5 ? '#45403b' : '#2e2a27');
      blob(400, 40, 40, '#2a1d17'); blob(400, 40, 14, '#ff5a1a');
      c.strokeStyle = '#ff6a1a'; c.lineWidth = 6; c.beginPath(); c.moveTo(395, 50); c.bezierCurveTo(350, 90, 360, 150, 300, 200); c.stroke();
      c.strokeStyle = '#ffb24a'; c.lineWidth = 2; c.stroke();
      [[395, 50], [372, 92], [355, 140], [330, 178], [300, 200]].forEach(p => features.hot.push({ x: p[0], y: p[1], T: 700 + rnd() * 300 }));
      for (let i = 0; i < 2; i++) features.hot.push({ x: 200 + rnd() * 80, y: 60 + rnd() * 80, T: 120 + rnd() * 60 });
      c.strokeStyle = '#8c8170'; c.lineWidth = 5; c.lineJoin = 'round'; VROUTE.forEach(R2 => { c.beginPath(); R2.forEach((q, j) => j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); });
      features.roads = [[0, 140, 280, 250], [120, 0, 150, WY]];
      for (let i = 0; i < 10; i++) { const x = 20 + rnd() * 200, y = 100 + rnd() * 160; c.fillStyle = '#9a8f80'; c.fillRect(x, y, 7, 6); features.houses.push({ x, y }); }
    } else {
      c.fillStyle = '#3f6a3a'; c.fillRect(0, 0, WX, WY);
      c.strokeStyle = 'rgba(20,40,20,.35)'; c.lineWidth = 1; for (let k2 = 0; k2 < 14; k2++) { c.beginPath(); for (let x = 0; x <= WX; x += 10) c.lineTo(x, 20 * k2 + Math.sin(x / 40 + k2) * 8); c.stroke(); }
      c.fillStyle = '#7a5a3a'; c.beginPath(); c.moveTo(150, 0); c.bezierCurveTo(220, 80, 160, 170, 260, WY); c.lineTo(340, WY); c.bezierCurveTo(260, 170, 300, 80, 210, 0); c.fill();
      for (let i = 0; i < 160; i++) blob(170 + rnd() * 140, rnd() * WY, 1 + rnd() * 3, '#5e4630');
      for (let i = 0; i < 16; i++) { const x = 80 + rnd() * 320, y = rnd() * WY; c.fillStyle = '#a07a60'; c.fillRect(x, y, 7, 6); features.houses.push({ x, y }); }
    }
    // launch point
    c.fillStyle = '#e9eef0'; c.fillRect(HOME.x - 6, HOME.y - 6, 12, 12); c.fillStyle = '#ff7a1a'; c.font = 'bold 9px sans-serif'; c.fillText('H', HOME.x - 3, HOME.y + 3);
  }

  /* ---------------- search pattern ---------------- */
  function buildPath(sc) {
    const sw = P.foot(ALT(), SAX.SENS.lwir.hfov), sp = sw * 0.8;   // narrowest detecting sensor (LWIR) + 20 % overlap
    const pts = [];
    if (sc === SAX.SCEN.earthquake) {                                  // expanding square
      let cx = 240, cy = 140, l = sp, dir = 0; pts.push({ x: cx, y: cy });
      const d = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (let i = 0; i < 22; i++) { cx += d[dir][0] * l; cy += d[dir][1] * l; pts.push({ x: clamp(cx, 50, 410), y: clamp(cy, 10, 270) }); dir = (dir + 1) % 4; if (i % 2) l += sp; }
    } else if (sc === SAX.SCEN.wildfire) {                             // perimeter rings, outside the fire core
      for (let r = 165; r >= 100; r -= sp) { const n = 14; for (let i = 0; i <= n; i++) { const a = Math.PI * 0.5 + i / n * Math.PI; pts.push({ x: clamp(300 + Math.cos(a) * r, 40, 410), y: clamp(150 + Math.sin(a) * r * 0.85, 10, 270) }); } }
    } else if (sc === SAX.SCEN.volcano) {                              // along evacuation roads, two offsets
      [-sp / 2, sp / 2].forEach((o, k) => { VROUTE[k].forEach(p => pts.push({ x: p[0] + o, y: p[1] + o * 0.3 })); });
    } else {                                                           // parallel strips
      const x0 = 70, x1 = sc === SAX.SCEN.tsunami ? 300 : 405, y0 = 15, y1 = 265;
      if (sc === SAX.SCEN.landslide) { let dir = 1; for (let x = 160; x <= 330; x += sp) { pts.push({ x, y: dir > 0 ? y0 : y1 }, { x, y: dir > 0 ? y1 : y0 }); dir = -dir; } }
      else { let dir = 1; for (let y = y0; y <= y1; y += sp) { pts.push({ x: dir > 0 ? x0 : x1, y }, { x: dir > 0 ? x1 : x0, y }); dir = -dir; } }
    }
    return { pts, sw, sp };
  }

  /* ---------------- reset ---------------- */
  function reset() {
    const sc = SAX.SCEN[S.scen];
    paint(S.scen);
    const path = buildPath(sc);
    Object.assign(S, {
      t: 0, path: path.pts, sw: path.sw, sp: path.sp, wp: 0,
      d: { x: HOME.x, y: HOME.y, h: 0, state: 'idle', alt: 0, loiter: 0, dropped: false, v: 0, prev: null },
      batWh: 444 * 0.8, batMax: 444 * 0.8, fault: { motors: [], d435: false, lwir: false, servo: false, packB: false }, piDown: 0, slamLost: false, alerts: [], nav: S.gps ? 'gnss' : 'slam', anchor: { x: HOME.x, y: HOME.y }, flown: 0, err: { x: 0, y: 0 }, errDir: rnd() * 6.28,
      reanchor: 0, link: 'wifi', below: 0, sample: 0, lost: 0, rssi: -40, loraQ: [], loraBusy: 0,
      surv: [], hot: features.hot.map(h => Object.assign({ seen: 0 }, h)), pins: [], heatOnly: [], log: [],
      cnt: { mav: 0, ws: 0, wifiP: 0, loraP: 0, merge: 0, det: 0, fa: 0, bytes: 0 }, trail: [], done: false, rtlWhy: '',
      pk: [], con: [], notif: [], seq: 0, series: { rssi: [], lrssi: [], bat: [], cpu: [], temp: [] }, pf: 0, pfI: 0, secT: 0, cpu: 12, temp: 42, lrssi: -40
    });
    seed = 999 + Object.keys(SAX.SCEN).indexOf(S.scen) * 31;
    const H = features.houses;
    sc.survivors.forEach((sv, i) => {
      let p;
      if ((sv.t === 'rooftop' || sv.t === 'debris' || sv.t === 'shelter') && H.length) { const hh = H[Math.floor(rnd() * H.length)]; p = { x: hh.x + (rnd() - 0.5) * 4, y: hh.y + (rnd() - 0.5) * 4 }; }
      else if (sc === SAX.SCEN.wildfire) { const a = Math.PI * (0.6 + rnd() * 0.8), rr = 105 + rnd() * 55; p = { x: 300 + Math.cos(a) * rr, y: clamp(150 + Math.sin(a) * rr * 0.85, 15, 265) }; }
      else if (sc === SAX.SCEN.volcano) { const R2 = VROUTE[i % 2], j = 1 + Math.floor(rnd() * (R2.length - 2)), u = rnd(); p = { x: R2[j][0] + (R2[j + 1][0] - R2[j][0]) * u + (rnd() - 0.5) * 6, y: R2[j][1] + (R2[j + 1][1] - R2[j][1]) * u + (rnd() - 0.5) * 6 }; }
      else if (sc === SAX.SCEN.landslide) { p = { x: 175 + rnd() * 130, y: 20 + rnd() * 240 }; }
      else { p = { x: 80 + rnd() * 200, y: 25 + rnd() * 230 }; }
      S.surv.push(Object.assign({ type: sv.t, id: i + 1, found: 0, lastSeen: -99, reports: 0 }, p));
    });
    log('sys', `Mission loaded: ${sc.name}. Strip spacing ${path.sp.toFixed(1)} m from LWIR swath ${path.sw.toFixed(1)} m at ${ALT()} m.`);
    SAX.twinFault && SAX.twinFault(S.fault);
    SAX.drawPhysicsFor && SAX.drawPhysicsFor(S.scen);
  }
  const LV = { sys: ['INFO', 'mission'], nav: ['WARN', 'nav'], link: ['WARN', 'link'], srv: ['INFO', 'api'], det: ['INFO', 'ai'], act: ['INFO', 'cmd'], alert: ['ERROR', 'failsafe'], pre: ['INFO', 'preflight'] };
  function con(lvl, src, msg) { S.con.push({ t: S.t || 0, lvl, src, msg }); if (S.con.length > 400) S.con.splice(0, S.con.length - 400); }
  function log(kind, msg) { const ts = fmtT(S.t || 0); S.log.unshift({ kind, msg: `${ts}  ${msg}` }); if (S.log.length > 60) S.log.pop(); const l = LV[kind] || ['INFO', kind]; con(l[0], l[1], msg); }
  const fmtT = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  /* ---------------- physics hooks ---------------- */
  function power() {
    const sc = SAX.SCEN[S.scen], tot = P.totals({ payload: S.payload, dropped: S.d.dropped });
    const rho = P.rho(sc.elev + ALT(), sc.amb), hv = P.hover(tot.m, SAX.FRAME.propIn, rho, SAX.ui.FM, SAX.ui.eta);
    const w = sc.wind + S.windX, windF = 1 + 0.012 * w * w / 4;                 // drag/gust penalty grows with wind²
    const mm = motorMode(tot.m);
    // total induced power ∝ W^1.5 / √n  →  with n active motors instead of 6 the hover power rises by √(6/n)
    return { P: hv.total * Math.sqrt(6 / mm.active) * windF + tot.avionics, m: tot.m, rho, mm, perMotorA: hv.Pe * Math.pow(6 / mm.active, 1.5) / 22.2 };
  }
  function wifiRssi(dd) {                                             // 2.4 GHz, 20 dBm + 5 dBi + 5 dBi, log-distance
    const sc = SAX.SCEN[S.scen], n = sc.wifiRisk.startsWith('high') ? 2.9 : sc.wifiRisk.startsWith('medium') ? 2.6 : 2.3;
    return 20 + 10 - 40.0 - 10 * n * Math.log10(Math.max(dd, 1));
  }

  /* ---------------- step ---------------- */
  function step(dt) {
    const sc = SAX.SCEN[S.scen], d = S.d;
    if (d.state === 'idle') return;
    S.t += dt;
    if (d.state === 'preflight') { preflight(dt); return; }
    periodic(dt);
    // --- navigation: GNSS vs anchored SLAM ---
    if (!S.gps && S.nav === 'gnss') { S.nav = 'slam'; S.anchor = { x: d.x, y: d.y }; S.flown = 0; log('nav', `GNSS lost (HDOP>5). Last fix latched as ENU anchor. ORB-SLAM3 is now primary.`); }
    if (S.gps && S.nav === 'slam') { S.reanchor += dt; if (S.reanchor > 3) { S.nav = 'gnss'; S.reanchor = 0; log('nav', `GNSS back (HDOP<2). EKF3 blended SLAM with fix over 1.5 s; drift ${Math.hypot(S.err.x, S.err.y).toFixed(1)} m → 0, new anchor set.`); } }
    if (S.nav === 'gnss') { S.err.x *= Math.max(0, 1 - dt / 1.5); S.err.y *= Math.max(0, 1 - dt / 1.5); }
    // --- links ---
    const dh = dist(d, HOME);
    S.rssi = S.wifi ? wifiRssi(dh) : -120;
    S.sample += dt;
    if (S.sample >= 5) {                                                // RSSI sampled every 5 s (patent)
      S.sample = 0;
      if (S.rssi < -75) S.below++; else S.below = 0;
      if (S.link === 'wifi' && S.below >= 3) { S.link = 'lora'; log('link', `Wi-Fi RSSI ${S.rssi.toFixed(0)} dBm below −75 for 15 s → LoRa mode. Video and voice suspended.`); }
      if (S.link === 'lora' && S.rssi >= -75) { S.link = 'wifi'; log('link', `Wi-Fi RSSI ${S.rssi.toFixed(0)} dBm → back to Wi-Fi. Video resumes; LoRa to warm standby.`); }
    }
    const wifiUp = linkW(), loraUp = S.lora && !(S.piDown > 0);
    if (!wifiUp && !loraUp) { S.lost += dt; if (S.lost > 60 && d.state !== 'rtl' && d.state !== 'landed') { d.state = 'rtl'; S.rtlWhy = 'Both links silent 60 s'; log('alert', 'No ground heartbeat on Wi-Fi or LoRa for 60 s → climb to 40 m and return to launch.'); } }
    else S.lost = 0;
    // telemetry streams
    if (wifiUp) { S.cnt.mav += dt * 50; S.cnt.ws += dt * 2; }
    else if (loraUp) { S.cnt.ws += dt * 0.5; }
    // LoRa queue: a packet occupies the channel for its time-on-air
    if (S.loraBusy > 0) S.loraBusy -= dt;
    if (loraUp && S.loraBusy <= 0 && S.loraQ.length && (S.link === 'lora' || !wifiUp)) { const pk = S.loraQ.shift(); S.loraBusy = P.toa(pk.bytes); deliver(pk, 'lora'); }
    // --- failures in progress ---
    if (S.piDown > 0) { S.piDown -= dt; if (S.piDown <= 0) { con('INFO', 'companion', 'Raspberry Pi 5 back online · ORB-SLAM3 relocalised · YOLO reloaded · links restored'); alert('Companion computer back online', 'ok'); } }
    if (S.fault.d435 && S.nav === 'slam' && !S.slamLost && ['takeoff', 'survey', 'loiter', 'rtl'].includes(d.state)) { S.slamLost = true; d.prev = d.state === 'rtl' ? 'rtl' : 'survey'; d.state = 'hold'; log('alert', 'No GPS and no SLAM camera → position unknown → altitude hold; app alert raised for manual control.'); alert('No GPS + no SLAM: altitude hold, manual control needed'); }
    if (S.slamLost && S.nav === 'gnss' && d.state === 'hold') { S.slamLost = false; d.state = d.prev || 'survey'; log('nav', 'GPS fix returned → position known again → mission resumes.'); }
    if (d.state === 'crash') { d.alt -= dt * 5; if (d.alt <= 0) { d.alt = 0; d.state = 'crashed'; S.done = true; log('alert', `Impact at ${(5).toFixed(0)} m/s. Last position and all survivor pins stay on the server; payload not delivered.`); alert('Drone down — crash site marked on the map'); } return; }
    // --- battery ---
    if (d.state !== 'landed') { const pw = power(); S.batWh -= pw.P * dt / 3600; S.pw = pw; }
    const batPct = S.batWh / S.batMax * 100;
    if (batPct < 20 && d.state !== 'rtl' && d.state !== 'landed') { d.state = 'rtl'; S.rtlWhy = 'Battery 20 %'; log('alert', 'Battery at 20 % of usable energy → return to launch.'); }
    // --- motion ---
    const spd = sc.speed;
    let tgt = null;
    if (d.state === 'takeoff') { d.alt += dt * 3; if (d.alt >= ALT()) { d.alt = ALT(); d.state = 'survey'; log('nav', `Reached ${ALT()} m AGL. Starting ${sc.pattern.toLowerCase()}.`); } }
    else if (d.state === 'survey') { tgt = S.path[S.wp]; if (!tgt) { d.state = 'rtl'; S.rtlWhy = 'Survey complete'; log('sys', 'Search pattern complete → return to launch.'); } }
    else if (d.state === 'loiter') { d.loiter -= dt; if (d.loiter <= 0) d.state = 'survey'; }
    else if (d.state === 'hold') { /* position hold on operator request */ }
    else if (d.state === 'rtl') { tgt = HOME; d.alt += (40 - d.alt) * Math.min(1, dt); }
    if (tgt) {
      const dx = tgt.x - d.x, dy = tgt.y - d.y, L = Math.hypot(dx, dy), mv = spd * dt;
      d.h = Math.atan2(dy, dx);
      if (L <= mv) { d.x = tgt.x; d.y = tgt.y; if (d.state === 'survey') S.wp++; else if (d.state === 'rtl') { d.state = 'landed'; d.alt = 0; S.done = true; log('sys', `Landed at launch (${S.rtlWhy}). Landing check: slope < 15°, no obstacle > 0.3 m.`); } }
      else { d.x += dx / L * mv; d.y += dy / L * mv; if (S.nav === 'slam') { S.flown += mv; S.errDir += (rnd() - 0.5) * 0.08; const k = SAX.ui.drift / 100 * mv; S.err.x += Math.cos(S.errDir) * k; S.err.y += Math.sin(S.errDir) * k; } }
      if (S.t % 1 < dt) S.trail.push({ x: d.x, y: d.y });
    }
    if (['survey', 'loiter', 'hold'].includes(d.state)) d.alt += clamp(ALT() - d.alt, -2 * dt, 2 * dt);   // altitude slider changes take effect in flight
    if ((d.state === 'survey' || d.state === 'loiter') && !(S.piDown > 0)) detect(dt);
  }

  /* ---------------- failures (fault injection) ---------------- */
  // Hexacopter with one dead motor: the opposite motor is throttled back to keep yaw/roll balance → 4 motors carry the weight.
  // Two dead motors that are opposite each other leave a flyable quad (4 motors). Any other pair → loss of control.
  function motorMode(mKg) {
    const F = S.fault ? S.fault.motors : [], n = F.length;
    let active = 6, ok = true;
    if (n === 1) active = 4;
    else if (n === 2) { active = 4; ok = (F[0] + 3) % 6 === F[1] || (F[1] + 3) % 6 === F[0]; }
    else if (n > 2) { active = Math.max(1, 6 - n); ok = false; }
    const need = mKg / active;                       // kg each active motor must lift
    if (need > S.maxThrust * 0.85) ok = false;      // keep ≥15 % control margin
    return { active, ok, need };
  }
  function alert(text, sev) { S.alerts.push({ t: S.t, text, sev: sev || 'bad' }); }
  function inject(k, i) {
    const d = S.d, f = S.fault, flying = !['idle', 'landed', 'crashed', 'preflight'].includes(d.state);
    if (k === 'clear') { S.fault = { motors: [], d435: false, lwir: false, servo: false, packB: f.packB }; S.slamLost = false; con('INFO', 'health', 'Faults cleared (battery pack B stays disconnected until landing).'); SAX.twinFault && SAX.twinFault(S.fault); return; }
    if (k === 'motor') {
      if (f.motors.includes(i)) return; f.motors.push(i);
      const tot = P.totals({ payload: S.payload, dropped: d.dropped }), mm = motorMode(tot.m), opp = (i + 3) % 6;
      con('ERROR', 'esc', `ESC ${i + 1}: RPM 0, phase current 0 A (BLHeli32 telemetry) → motor ${i + 1} failed`);
      if (mm.ok) {
        con('WARN', 'fc', `Motor-loss compensation: motor ${opp + 1} (opposite) throttled back · ${mm.active} motors now carry ${tot.m.toFixed(2)} kg → ${(mm.need * 1000).toFixed(0)} g each of ${(S.maxThrust * 1000).toFixed(0)} g max`);
        if (flying && d.state !== 'rtl') { d.state = 'rtl'; S.rtlWhy = `Motor ${i + 1} failure`; log('alert', `Motor ${i + 1} failed → degraded flight on ${mm.active} motors, yaw authority reduced → return to launch.`); }
        alert(`Motor ${i + 1} failed — returning on ${mm.active} motors`);
      } else {
        if (flying) { d.state = 'crash'; log('alert', `${f.motors.length} motors lost (${f.motors.map(x => x + 1).join(' + ')}) → not enough thrust or control → uncontrolled descent.`); }
        alert(`Loss of control — motors ${f.motors.map(x => x + 1).join(', ')} failed`);
      }
    }
    if (k === 'd435') { f.d435 = true; con('ERROR', 'camera', 'RealSense D435i: USB 3 device lost (no frames for 2 s) → RGB detection and ORB-SLAM3 stopped'); alert('RealSense lost — RGB detection and SLAM stopped'); }
    if (k === 'lwir') { f.lwir = true; con('ERROR', 'camera', 'Waveshare LWIR: /dev/video2 timeout → thermal confirmation unavailable, pins will be RGB-only'); alert('Thermal camera lost — RGB-only detections', 'warn'); }
    if (k === 'pi') { S.piDown = 45; con('ERROR', 'companion', 'Raspberry Pi 5 kernel panic → companion offline; flight controller continues the AUTO mission on its own; watchdog reboot in ~45 s'); alert('Companion computer rebooting — no detections, no data link for ~45 s'); }
    if (k === 'packB' && !f.packB) { f.packB = true; S.batWh /= 2; S.batMax = 222 * 0.8; con('ERROR', 'power', 'Battery B XT90 disconnected → bus on pack A only: 222 Wh total, current per pack doubled, voltage sag ~0.6 V'); alert('Battery B disconnected — half the energy left'); }
    if (k === 'servo') { f.servo = true; con('ERROR', 'payload', 'Release servo stalled (1.8 A, no position feedback) → latch cannot open'); alert('Release servo jammed — aid kit cannot drop', 'warn'); }
    SAX.twinFault && SAX.twinFault(S.fault);
  }

  /* ---------------- pre-flight, periodic server traffic, commands ---------------- */
  function preflight(dt) {
    const sc = SAX.SCEN[S.scen], pw = power(), L = PRE();
    S.pf += dt;
    while (S.pfI < L.length && S.pf >= L[S.pfI][0]) { const it = L[S.pfI++]; con(it[1], 'preflight', it[2]); }
    if (S.pfI >= L.length && S.pf > L[L.length - 1][0] + 0.6) { S.d.state = 'takeoff'; log('sys', `Armed. Climbing to ${ALT()} m AGL (${(pw.P).toFixed(0)} W hover estimate).`); }
  }
  function PRE() {
    if (S._pre) return S._pre;
    const sc = SAX.SCEN[S.scen], pw = power(), len = S.path.reduce((a, p, i) => i ? a + dist(p, S.path[i - 1]) : a, 0), end = 444 * 0.8 / pw.P * 60;
    const w = S.wifi ? wifiRssi(1) : null;
    S._pre = [
      [0.4, 'INFO', 'MAVLink HEARTBEAT sysid=1 compid=1 · ArduCopter 4.x · TELEM2 921600 baud'],
      [1.0, 'INFO', 'EKF3 healthy · IMU0/IMU1 consistent · compass ok · baro 1 hPa noise'],
      [1.6, S.gps ? 'INFO' : 'WARN', S.gps ? 'GNSS: RTK FIXED · HDOP 0.7 · 18 sats · origin set at launch' : 'GNSS: NO FIX → launch point stored as ENU anchor, mission starts on anchored SLAM'],
      [2.2, 'INFO', `Battery: 2× 6S 10 Ah in parallel · 25.1 V · 444 Wh (usable ${S.batMax.toFixed(0)} Wh)`],
      [2.9, 'INFO', 'RealSense D435i: USB 3.2 · depth 848×480@30 · RGB 1280×720@30 · IMU 200 Hz'],
      [3.5, 'INFO', 'Waveshare LWIR: /dev/video2 · 160×120 @ 9 FPS · shutter calibration done'],
      [4.1, 'INFO', 'YOLOv8n INT8 (NCNN) loaded · warm-up 66 ms/frame on Cortex-A76'],
      [4.7, 'INFO', 'ORB-SLAM3 RGB-D initialised · 1000 ORB features · map 0 keyframes'],
      [5.3, S.lora ? 'INFO' : 'WARN', S.lora ? 'LoRa RYLR998: AT+PARAMETER=9,7,1,8 (SF9/BW125/CR4/5) · ping ground node OK · RSSI −41 dBm' : 'LoRa: no reply from ground node — fallback link unavailable'],
      [5.9, S.wifi ? 'INFO' : 'WARN', S.wifi ? `Wi-Fi: associated to ground AP · RSSI ${w.toFixed(0)} dBm · RTSP ready` : 'Wi-Fi: not associated — telemetry will use LoRa only'],
      [6.5, 'INFO', `Mission uploaded: ${S.path.length} waypoints · ${(len / 1000).toFixed(2)} km · ~${(len / sc.speed / 60).toFixed(0)} min (endurance ${end.toFixed(0)} min)`],
      [7.1, 'INFO', 'Geofence loaded · RTL altitude 40 m · ground heartbeat mirrored on LoRa'],
      [7.8, 'INFO', 'Arming checks passed · ARMING motors (DSHOT300)']
    ];
    return S._pre;
  }
  function periodic(dt) {
    S.secT += dt;
    if (S.secT < 1) return;
    S.secT -= 1;
    const d = S.d, wifiUp = linkW(), sec = Math.floor(S.t), sc = SAX.SCEN[S.scen];
    const busy = d.state === 'survey' || d.state === 'loiter';
    S.cpu = clamp(16 + (busy ? 48 : 8) + (wifiUp ? 12 : 0) + (rnd() - 0.5) * 8, 5, 99);
    S.temp = S.temp + ((42 + S.cpu * 0.32 + (sc.amb - 25) * 0.5) - S.temp) * 0.08;
    const dh = Math.max(1, dist(d, HOME)); S.lrssi = 22 + 5.5 + 2.15 - 31.2 - 27 * Math.log10(dh);
    const push = (k, v) => { S.series[k].push(v); if (S.series[k].length > 180) S.series[k].shift(); };
    push('rssi', S.wifi ? S.rssi : -100); push('lrssi', S.lora ? S.lrssi : -140); push('bat', clamp(S.batWh / S.batMax * 100, 0, 100)); push('cpu', S.cpu); push('temp', S.temp);
    if (wifiUp && sec % 2 === 0) con('INFO', 'ws', `/ws/telemetry → 2 clients · pos, alt ${d.alt.toFixed(0)} m, batt ${(S.batWh / 3.552).toFixed(0)} %, ${S.nav.toUpperCase()} (186 B)`);
    if (wifiUp && sec % 5 === 0) con('DEBUG', 'mavlink', `HEARTBEAT · mode ${{ takeoff: 'GUIDED', survey: 'AUTO', loiter: 'LOITER', rtl: 'RTL', hold: 'BRAKE', landed: 'LAND' }[d.state] || 'AUTO'} · armed ${d.state === 'landed' ? 0 : 1} · VISION_POSITION_ESTIMATE 30 Hz`);
    if (wifiUp && sec % 10 === 0) con('INFO', 'rtsp', `/live · H.264 1280×720 · ${(1.4 + rnd() * 0.6).toFixed(1)} Mb/s · ${SAX.ui.thermal ? 'LWIR' : 'RGB'} stream`);
    if (!wifiUp && S.lora && sec % 5 === 0) { const b = 12; con('INFO', 'lora', `← heartbeat ${b} B · ${(P.toa(b) * 1000).toFixed(0)} ms on air · RSSI ${S.lrssi.toFixed(0)} dBm · SNR ${(8 + (rnd() - 0.5) * 3).toFixed(1)} dB`); S.cnt.bytes += b; }
    if (!wifiUp && !S.lora && sec % 5 === 0) con('WARN', 'link', `No heartbeat from drone for ${S.lost.toFixed(0)} s (RTL at 60 s)`);
  }
  // CRC-16/CCITT-FALSE
  function crc16(bytes) { let c = 0xffff; for (const b of bytes) { c ^= b << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; }
  function encode(pk, ll) {
    const d = S.d, bat = Math.round(clamp(S.batWh / S.batMax * 100, 0, 100)), types = Object.keys(SAX.SURV_TYPES);
    const st = S.surv[pk.sid - 1] ? types.indexOf(S.surv[pk.sid - 1].type) : 0;
    const flags = (pk.nav === 'slam' ? 1 : 0) | ((S.link === 'wifi' ? 0 : 1) << 1) | ((pk.pr === 'CRITICAL' ? 1 : 0) << 2) | ((pk.conf === 'RGB + LWIR' ? 1 : 0) << 3);
    const F = [['type', 1, 0x02, '0x02 survivor'], ['seq', 2, S.seq & 0xffff, String(S.seq)], ['lat', 4, Math.round(ll.lat * 1e7), ll.lat.toFixed(7) + '°'], ['lon', 4, Math.round(ll.lon * 1e7), ll.lon.toFixed(7) + '°'],
      ['alt', 2, Math.round(d.alt * 10), d.alt.toFixed(1) + ' m'], ['batt', 1, bat, bat + ' %'], ['flags', 1, flags, `nav=${pk.nav === 'slam' ? 'SLAM' : 'GNSS'} link=${S.link === 'wifi' ? 'WiFi' : 'LoRa'} prio=${pk.pr === 'CRITICAL' ? 1 : 0} conf=${pk.conf === 'RGB + LWIR' ? 2 : 1}`],
      ['acc', 2, Math.min(65535, Math.round(pk.unc * 10)), '±' + pk.unc.toFixed(1) + ' m'], ['class', 1, st, SAX.SURV_TYPES[types[st]].label], ['time', 4, Math.floor(S.t), fmtT(S.t)]];
    const bytes = [];
    F.forEach(f => { let v = f[2]; if (v < 0) v = (v + 2 ** (8 * f[1])); for (let i = f[1] - 1; i >= 0; i--) bytes.push(Math.floor(v / 2 ** (8 * i)) & 0xff); });
    const c = crc16(bytes); bytes.push(c >> 8, c & 0xff); F.push(['crc16', 2, c, '0x' + c.toString(16).padStart(4, '0') + ' ok']);
    return { bytes, fields: F };
  }
  const cmd = (name, arg) => {
    const d = S.d, wifiUp = linkW(), via = wifiUp ? 'MAVLink over Wi-Fi' : S.lora ? 'LoRa command (6 B)' : null;
    con('INFO', 'ws', `← app command {"cmd":"${name}"${arg ? `,"id":"P${arg}"` : ''}}`);
    const fly = { start: 1, rtl: 1, pause: 1, resume: 1, drop: 1 };
    if (fly[name] && name !== 'start' && !via) { con('WARN', 'cmd', `No link to drone — "${name}" queued until a link returns`); return; }
    if (name === 'start') { if (d.state === 'idle') { d.state = 'preflight'; S.pf = 0; S.pfI = 0; S._pre = null; con('INFO', 'mission', `Mission start requested · ${SAX.SCEN[S.scen].name} · pre-flight checks`); } }
    else if (name === 'rtl') { if (d.state !== 'landed' && d.state !== 'idle') { d.state = 'rtl'; S.rtlWhy = 'Operator RTL'; con('INFO', 'mavlink', `→ COMMAND_LONG MAV_CMD_NAV_RETURN_TO_LAUNCH via ${via} · ACK ACCEPTED`); } }
    else if (name === 'pause') { if (d.state === 'survey' || d.state === 'loiter') { d.prev = 'survey'; d.state = 'hold'; con('INFO', 'mavlink', `→ MAV_CMD_DO_PAUSE_CONTINUE (pause) via ${via} · ACK ACCEPTED`); } }
    else if (name === 'resume') { if (d.state === 'hold') { d.state = d.prev || 'survey'; con('INFO', 'mavlink', `→ MAV_CMD_DO_PAUSE_CONTINUE (continue) via ${via} · ACK ACCEPTED`); } }
    else if (name === 'drop') { if (!d.dropped && d.alt > 1) { if (S.fault.servo) log('alert', 'Operator release: servo PWM 2 ms sent but the servo is jammed — container still attached.'); else { d.dropped = true; log('act', `Operator release: servo PWM 2 ms → latch open, medical container (${130 + S.payload} g) dropped.`); } } }
    else if (name === 'voice') { con('INFO', 'audio', `Push-to-talk: operator voice → Opus 32 kb/s over Wi-Fi → drone speaker (95 dB) · mic return channel open`); }
    else if (name === 'dispatch' || name === 'rescued') { const p = S.pins.find(q => q.no === arg); if (p) { p.status = name === 'dispatch' ? 'assigned' : 'rescued'; con('INFO', 'api', `PATCH /api/survivors/P${arg} {"status":"${p.status}"} 200 OK → broadcast to 2 clients`); } }
  };

  /* ---------------- detection (physics-based) ---------------- */
  function inFoot(p, fov) { const d = S.d, fw = P.foot(d.alt, fov.hfov) / 2, fh = P.foot(d.alt, fov.vfov) / 2; const dx = p.x - d.x, dy = p.y - d.y, c = Math.cos(-d.h), s = Math.sin(-d.h); const u = dx * c - dy * s, v = dx * s + dy * c; return Math.abs(v) < fw && Math.abs(u) < fh; }
  function detect(dt) {
    const sc = SAX.SCEN[S.scen], d = S.d, alt = d.alt;
    S.surv.forEach(sv => {
      if (!inFoot(sv, SAX.SENS.lwir) && !inFoot(sv, SAX.SENS.rgb)) return;
      if (S.t - sv.lastSeen < 25) return;
      const ty = SAX.SURV_TYPES[sv.type];
      const pxRGB = P.pxOn(alt, SAX.SENS.rgb);                                       // pixels across the person
      const rgbScore = S.fault.d435 ? 0 : clamp((pxRGB - 6) / 10, 0, 1) * ty.vis * sc.vis * (S.night ? 0.12 : 1);   // cover, smoke/dust and darkness lower the hit rate
      const Tg = (S.night ? -6 : 0) + (S.night ? (sv.type === 'water' ? sc.amb - 2 : sc.amb) : (sv.type === 'rooftop' || sv.type === 'debris' || sv.type === 'vehicle') ? sc.sun : (sv.type === 'water' ? sc.amb - 2 : sc.amb));
      const mx = P.mixed(alt, ty.skin, 34, Tg, sc.amb);
      const thermal = !S.fault.lwir && inFoot(sv, SAX.SENS.lwir) && mx.dT > SAX.ui.dTmin;
      const rgbHit = inFoot(sv, SAX.SENS.rgb) && rnd() < rgbScore * dt * 1.6;
      const rgbBlind = !inFoot(sv, SAX.SENS.rgb) || rgbScore < 0.05;                  // RGB cannot resolve this person at all
      if (!rgbHit && !(thermal && rgbBlind && rnd() < dt * 0.8)) return;               // otherwise wait for RGB on this pass
      sv.lastSeen = S.t; S.cnt.det++;
      const confirmed = rgbHit && thermal;
      if (!rgbHit && thermal) { S.heatOnly.push({ x: sv.x, y: sv.y, t: S.t, real: true }); log('det', `Heat-only blob ΔT ${mx.dT.toFixed(1)} °C (pixel fill ${(mx.f * 100).toFixed(0)} %) — no RGB shape, logged not pinned.`); return; }
      sv.found = Math.max(sv.found, confirmed ? 2 : 1); sv.reports++;
      // localisation error: navigation drift + ray-cast error (1° attitude → alt·tan1°) + small noise
      const ray = alt * Math.tan(Math.PI / 180);
      const est = { x: sv.x + S.err.x + (rnd() - 0.5) * ray * 2, y: sv.y + S.err.y + (rnd() - 0.5) * ray * 2 };
      const unc = Math.hypot(S.err.x, S.err.y) + ray + (S.nav === 'gnss' ? 0.05 : 0);
      const pr = confirmed && sv.type !== 'water' ? (rnd() > 0.4 ? 'CRITICAL' : 'NORMAL') : 'NORMAL';
      const pk = { kind: 'surv', sid: sv.id, est, unc, conf: confirmed ? 'RGB + LWIR' : 'RGB only', type: ty.label, pr, dT: mx.dT, px: pxRGB, bytes: 24, t: S.t, nav: S.nav };
      log('det', `Survivor ${confirmed ? 'confirmed (RGB + LWIR, ΔT ' + mx.dT.toFixed(1) + ' °C)' : 'seen by RGB only (LWIR ΔT ' + mx.dT.toFixed(1) + ' °C)'} — ${ty.label}. ${pxRGB.toFixed(0)} px on target.`);
      send(pk);
      if (d.state === 'survey') { d.state = 'loiter'; d.loiter = 10; if (!d.dropped && confirmed && sc.aid && S.fault.servo) { log('alert', 'Release command sent but the servo is jammed — aid kit still on board.'); } else if (!d.dropped && confirmed && sc.aid) { d.dropped = true; log('act', `Hover 10 s overhead: speaker message played, medical container (${130 + S.payload} g) released by the latch. Mass drops, hover power falls.`); } else log('act', 'Hover 10 s overhead to refine position and play voice message.'); }
    });
    S.hot.forEach(hs => {
      if (S.fault.lwir || !inFoot(hs, SAX.SENS.lwir) || S.t - hs.seen < 30) return;
      hs.seen = S.t; S.cnt.fa++;
            S.heatOnly.push({ x: hs.x, y: hs.y, t: S.t, real: false, T: hs.T });
      log('det', `LWIR hot spot, apparent ${Math.min(P.hotspot(alt, hs.T, sc.amb), 300).toFixed(0)}${P.hotspot(alt, hs.T, sc.amb) > 300 ? '+' : ''} °C in a ${P.gsd(alt, SAX.SENS.lwir).toFixed(2)} m pixel${hs.T > 300 ? ' (sensor range ends ~300 °C)' : ''}. No human shape in RGB → heat-only alert, not a survivor.`);
    });
  }
  function send(pk) {
    const wifiUp = linkW();
    if (wifiUp) deliver(pk, 'wifi'); else { S.loraQ.push(pk); if (!S.lora) log('link', 'No link: packet held in the on-board queue.'); }
  }
  function deliver(pk, via) {
    if (via === 'wifi') S.cnt.wifiP++; else S.cnt.loraP++;
    S.cnt.bytes += pk.bytes; S.seq++;
    const llp = P.enuToLL(SITES[S.scen][0], SITES[S.scen][1], pk.est.x - HOME.x, HOME.y - pk.est.y), enc = encode(pk, llp);
    const rec = { t: S.t, via, bytes: enc.bytes, fields: enc.fields, seq: S.seq, toa: P.toa(24), rssi: via === 'lora' ? S.lrssi : S.rssi };
    S.pk.unshift(rec); if (S.pk.length > 40) S.pk.pop();
    // server: spatial dedup within 3 m (patent) — drift can make the same person look like two
    const near = S.pins.find(p => Math.hypot(p.est.x - pk.est.x, p.est.y - pk.est.y) < 3);
    if (via === 'lora') con('INFO', 'lora', `← 24 B seq=${S.seq} · ${(rec.toa * 1000).toFixed(0)} ms on air · RSSI ${S.lrssi.toFixed(0)} dBm · CRC ok`);
    if (near) { near.n++; near.unc = Math.min(near.unc, pk.unc); if (pk.conf === 'RGB + LWIR') near.conf = pk.conf; S.cnt.merge++; rec.pin = near.no; rec.merged = true; con('INFO', 'api', `POST /api/survivors 200 OK · merged into P${near.no} (${Math.hypot(near.est.x - pk.est.x, near.est.y - pk.est.y).toFixed(1)} m < 3 m)`); log('srv', `Dedup: report ${pk.sid}#${S.surv[pk.sid - 1].reports} merged into pin P${near.no} (< 3 m).`); return; }
    const no = S.pins.length + 1;
    rec.pin = no;
    S.pins.push(Object.assign({ no, via, n: 1, at: S.t, status: 'new', ll: llp }, pk));
    S.notif.push({ no, pr: pk.pr, type: pk.type, conf: pk.conf, unc: pk.unc, t: S.t });
    rec.json = { type: 'survivor', id: 'P' + no, lat: +llp.lat.toFixed(7), lon: +llp.lon.toFixed(7), acc_m: +pk.unc.toFixed(1), priority: pk.pr, confirm: pk.conf.replace(' + ', '+'), class: pk.type, via, nav: pk.nav.toUpperCase(), drone: 'SAADAXA-01', t: fmtT(S.t) };
    con('INFO', 'api', `POST /api/survivors 201 Created · P${no} ${pk.pr} · ws broadcast → 2 clients`);
    const ll = P.enuToLL(SITES[S.scen][0], SITES[S.scen][1], pk.est.x - HOME.x, HOME.y - pk.est.y);
    log('srv', `Pin P${no} via ${via === 'wifi' ? 'Wi-Fi' : 'LoRa (' + (P.toa(pk.bytes) * 1000).toFixed(0) + ' ms on air)'}: ${ll.lat.toFixed(6)}, ${ll.lon.toFixed(6)} ±${pk.unc.toFixed(1)} m, ${pk.pr}. Pushed to app.`);
  }

  /* ---------------- drawing ---------------- */
  const map = $('mapc'), mc = map.getContext('2d');
  function drawMap(ctx, W, H, opt) {
    const k = Math.min(W / WX, H / WY), ox = (W - WX * k) / 2, oy = (H - WY * k) / 2, X = x => ox + x * k, Y = y => oy + y * k;
    ctx.fillStyle = '#0c1013'; ctx.fillRect(0, 0, W, H); ctx.drawImage(terrain, ox, oy, WX * k, WY * k);
    const d = S.d;
    if (!opt.mini) {
      // Wi-Fi −75 dBm contour (where the link switches)
      const sc = SAX.SCEN[S.scen], n = sc.wifiRisk.startsWith('high') ? 2.9 : sc.wifiRisk.startsWith('medium') ? 2.6 : 2.3, r75 = Math.pow(10, (30 - 40 + 75) / (10 * n));
      if (S.wifi) { ctx.strokeStyle = 'rgba(63,193,176,.7)'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(X(HOME.x), Y(HOME.y), r75 * k, -1.6, 1.6); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(63,193,176,.9)'; ctx.font = '11px IBM Plex Sans, sans-serif'; ctx.fillText('Wi-Fi −75 dBm', X(HOME.x) + Math.min(r75, 300) * k * 0.72, Y(HOME.y) - Math.min(r75, 300) * k * 0.72); }
      // planned path
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.setLineDash([3, 4]); ctx.beginPath(); S.path.forEach((p, i) => i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))); ctx.stroke(); ctx.setLineDash([]);
      // covered swath
      ctx.strokeStyle = 'rgba(255,150,60,.13)'; ctx.lineWidth = Math.max(1, P.foot(ALT(), SAX.SENS.lwir.hfov) * k); ctx.lineCap = 'round'; ctx.beginPath(); S.trail.forEach((p, i) => i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))); ctx.stroke(); ctx.lineWidth = 1;
      // truth (survivors) if asked
      if (SAX.ui.truth) S.surv.forEach(sv => { ctx.strokeStyle = sv.found ? '#7dff9a' : '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(sv.x), Y(sv.y), 4, 0, 7); ctx.stroke(); ctx.lineWidth = 1; });
      // heat-only alerts
      S.heatOnly.forEach(h => { ctx.strokeStyle = '#ffb24a'; ctx.beginPath(); ctx.moveTo(X(h.x) - 4, Y(h.y) - 4); ctx.lineTo(X(h.x) + 4, Y(h.y) + 4); ctx.moveTo(X(h.x) + 4, Y(h.y) - 4); ctx.lineTo(X(h.x) - 4, Y(h.y) + 4); ctx.stroke(); });
      // sensor footprints
      const fp = (s, col) => { const fw = P.foot(d.alt, s.hfov), fh = P.foot(d.alt, s.vfov); ctx.save(); ctx.translate(X(d.x), Y(d.y)); ctx.rotate(d.h); ctx.strokeStyle = col; ctx.strokeRect(-fh / 2 * k, -fw / 2 * k, fh * k, fw * k); ctx.restore(); };
      if (d.alt > 1) { fp(SAX.SENS.rgb, 'rgba(255,255,255,.75)'); fp(SAX.SENS.lwir, 'rgba(255,122,26,.95)'); }
    }
    // pins (what the server/app believe), with uncertainty circles
    S.pins.forEach(p => {
      const x = X(p.est.x), y = Y(p.est.y);
      ctx.fillStyle = p.pr === 'CRITICAL' ? 'rgba(255,90,79,.18)' : 'rgba(106,168,255,.18)'; ctx.beginPath(); ctx.arc(x, y, Math.max(3, p.unc * k), 0, 7); ctx.fill();
      ctx.fillStyle = p.pr === 'CRITICAL' ? '#ff5a4f' : '#6aa8ff'; ctx.beginPath(); ctx.arc(x, y - 7, 5.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 4, y - 5); ctx.lineTo(x, y + 1); ctx.lineTo(x + 4, y - 5); ctx.fill();
      if (!opt.mini) { ctx.fillStyle = '#fff'; ctx.font = 'bold 10px IBM Plex Sans, sans-serif'; ctx.fillText('P' + p.no, x + 7, y - 8); }
    });
    // drone (app shows the estimated position; map shows true + estimate when drifting)
    const drawDrone = (x, y, col, ghost) => { ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(d.h); ctx.globalAlpha = ghost ? 0.5 : 1; ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(3, -3); ctx.lineTo(3, 3); ctx.fill(); ctx.restore(); };
    if (d.state === 'crashed' || d.state === 'crash') { ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(d.x) - 9, Y(d.y) - 9); ctx.lineTo(X(d.x) + 9, Y(d.y) + 9); ctx.moveTo(X(d.x) + 9, Y(d.y) - 9); ctx.lineTo(X(d.x) - 9, Y(d.y) + 9); ctx.stroke(); ctx.lineWidth = 1; }
    const est = { x: d.x + S.err.x, y: d.y + S.err.y };
    if (opt.mini) drawDrone(est.x, est.y, '#ff7a1a');
    else { if (S.nav === 'slam') { ctx.strokeStyle = 'rgba(255,122,26,.6)'; ctx.beginPath(); ctx.moveTo(X(d.x), Y(d.y)); ctx.lineTo(X(est.x), Y(est.y)); ctx.stroke(); drawDrone(est.x, est.y, '#ffb24a', true); ctx.fillStyle = '#6aa8ff'; ctx.fillRect(X(S.anchor.x) - 3, Y(S.anchor.y) - 3, 6, 6); ctx.fillStyle = '#cfe0ff'; ctx.font = '10px IBM Plex Sans, sans-serif'; ctx.fillText('ENU anchor', X(S.anchor.x) + 5, Y(S.anchor.y) - 4); } drawDrone(d.x, d.y, '#ff7a1a'); }
  }

  /* video tile: what the drone camera would stream (RGB or LWIR palette) */
  const vid = $('vidc'), vc = vid.getContext('2d', { willReadFrequently: true });
  function drawVideo() {
    const W = vid.width, H = vid.height, d = S.d;
    const wifiUp = linkW();
    vc.fillStyle = '#0b0d0f'; vc.fillRect(0, 0, W, H);
    if (!wifiUp || d.alt < 1) { vc.fillStyle = '#f2b84b'; vc.font = '600 13px IBM Plex Sans, sans-serif'; vc.textAlign = 'center'; vc.fillText(d.alt < 1 ? 'On ground' : 'Video suspended', W / 2, H / 2 - 6); vc.fillStyle = '#9aa6ad'; vc.font = '11px IBM Plex Sans, sans-serif'; vc.fillText(d.alt < 1 ? '' : `LoRa carries coordinates only (${(P.bitrate() / 1000).toFixed(2)} kb/s)`, W / 2, H / 2 + 12); vc.textAlign = 'start'; return; }
    const fw = P.foot(d.alt, SAX.SENS.lwir.hfov), sx = (d.x - fw / 2) * 2, sy = (d.y - fw * 0.4) * 2;
    vc.save(); vc.translate(W / 2, H / 2); vc.rotate(-d.h - Math.PI / 2); vc.drawImage(terrain, sx, sy, fw * 2, fw * 0.8 * 2, -W / 2 - 20, -H / 2 - 20, W + 40, H + 40); vc.restore();
    if (SAX.ui.thermal) {
      const sc = SAX.SCEN[S.scen], im = vc.getImageData(0, 0, W, H), a = im.data;
      for (let i = 0; i < a.length; i += 4) { const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255; const hot = a[i] > 200 && a[i + 1] < 160; const v = hot ? 1 : clamp(0.25 + l * 0.35 + (sc.sun - 25) / 80, 0, 0.8); a[i] = 255 * Math.min(1, v * 1.6); a[i + 1] = 255 * clamp(v * 1.4 - 0.4, 0, 1); a[i + 2] = 255 * clamp(0.5 - v, 0, 1) + (hot ? 0 : 40 * (1 - v)); }
      vc.putImageData(im, 0, 0);
      // low resolution: 160×120 LWIR — pixelate
      const tmp = document.createElement('canvas'); tmp.width = 160 * W / 400 | 0; tmp.height = 120 * H / 300 | 0; tmp.getContext('2d').drawImage(vid, 0, 0, tmp.width, tmp.height); vc.imageSmoothingEnabled = false; vc.drawImage(tmp, 0, 0, W, H); vc.imageSmoothingEnabled = true;
    }
    S.surv.forEach(sv => { if (!inFoot(sv, SAX.SENS.lwir)) return; const dx = sv.x - d.x, dy = sv.y - d.y, c = Math.cos(-d.h - Math.PI / 2), s = Math.sin(-d.h - Math.PI / 2); const u = dx * c - dy * s, v = dx * s + dy * c; const px = W / 2 + u / fw * W, py = H / 2 + v / (fw * 0.8) * H; const r = Math.max(2, 0.5 / fw * W); vc.fillStyle = SAX.ui.thermal ? '#fff3c4' : '#d8c3a5'; vc.beginPath(); vc.arc(px, py, r, 0, 7); vc.fill(); if (sv.found) { vc.strokeStyle = '#7dff9a'; vc.strokeRect(px - r * 2.2, py - r * 2.2, r * 4.4, r * 4.4); } });
    if (S.night && !SAX.ui.thermal) { vc.fillStyle = 'rgba(2,4,12,.82)'; vc.fillRect(0, 0, W, H); }
    vc.fillStyle = 'rgba(0,0,0,.55)'; vc.fillRect(0, 0, W, 18); vc.fillStyle = '#e8ecee'; vc.font = '11px IBM Plex Mono, monospace'; vc.fillText(`${SAX.ui.thermal ? 'LWIR 160×120' : 'RGB 1280×720'}  ALT ${d.alt.toFixed(0)} m  H.264 RTSP`, 6, 13);
  }

  /* ---------------- server / app / infra DOM ---------------- */
  function ui() {
    const d = S.d, sc = SAX.SCEN[S.scen], bat = clamp(S.batWh / S.batMax * 100, 0, 100);
    const wifiUp = linkW(), est = { x: d.x + S.err.x, y: d.y + S.err.y };
    const ll = P.enuToLL(SITES[S.scen][0], SITES[S.scen][1], est.x - HOME.x, HOME.y - est.y);
    const pw = S.pw || power();
    const endMin = S.batWh / pw.P * 60;
    const set = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
    set('st-time', fmtT(S.t)); set('st-state', { idle: 'Ready — press Start', crash: 'Uncontrolled descent', crashed: 'Crashed', preflight: 'Pre-flight checks', takeoff: 'Take-off', survey: 'Searching', loiter: 'Hover over target', hold: 'Paused (hold)', rtl: 'Return to launch', landed: 'Landed' }[d.state]);
    set('st-nav', S.nav === 'gnss' ? 'GNSS (RTK)' : `Anchored SLAM · drift ${Math.hypot(S.err.x, S.err.y).toFixed(1)} m`);
    set('st-link', wifiUp ? `Wi-Fi ${S.rssi.toFixed(0)} dBm` : S.lora ? `LoRa ${S.loraQ.length ? '(' + S.loraQ.length + ' queued)' : ''}` : `No link ${S.lost.toFixed(0)} s / 60`);
    set('st-bat', `${bat.toFixed(0)} % · ${endMin.toFixed(0)} min left`); set('st-pow', `${pw.P.toFixed(0)} W at ${pw.m.toFixed(2)} kg`);
    set('st-found', `${S.pins.length} pins · ${S.surv.filter(s => s.found).length}/${S.surv.length} people`); set('ap-np', `${S.pins.length} pins · ${S.heatOnly.length} heat-only`);
    $('st-link').className = 'v ' + (wifiUp ? 'ok' : S.lora ? 'warn' : 'bad'); $('st-nav').className = 'v ' + (S.nav === 'gnss' ? 'ok' : 'warn');
    SAX.ops && SAX.ops.update();
    // infra diagram
    const L = (id, on, cls) => { const e = $(id); if (e) e.setAttribute('class', 'lk ' + (on ? cls : 'dead')); };
    L('lk-gnss', S.gps, 'gnss'); L('lk-wifi', wifiUp, 'wifi'); L('lk-lora1', S.lora, !wifiUp ? 'lora' : 'idle'); L('lk-lora2', S.lora, !wifiUp ? 'lora' : 'idle'); L('lk-app', true, 'wifi'); L('lk-cloud', false, 'idle');
    set('in-drone', d.state === 'idle' ? 'on ground' : d.state === 'rtl' ? 'RTL' : S.nav === 'gnss' ? 'GNSS nav' : 'SLAM nav'); set('in-mode', modeName());
  }
  function modeName() { return `${S.gps ? 'GPS on' : 'GPS off'} · ${S.wifi ? 'Wi-Fi on' : 'Wi-Fi off'} · ${S.lora ? 'LoRa on' : 'LoRa off'}`; }
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /* ---------------- loop ---------------- */
  const mini = $('minic'), mn = mini.getContext('2d');
  function fit(cv) { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2); const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return dpr; }
  let last = performance.now(), acc = 0, vis = true, uiT = 0;
  new IntersectionObserver(es => { vis = es.some(e => e.isIntersecting); }).observe($('live'));
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!vis) return;
    if (S.running && !S.done) { acc += dt * S.speed; while (acc > 0.1) { step(0.1); acc -= 0.1; } }
    const dpr = fit(map); mc.setTransform(dpr, 0, 0, dpr, 0, 0); drawMap(mc, map.width / dpr, map.height / dpr, {});
    const d2 = fit(mini); mn.setTransform(d2, 0, 0, d2, 0, 0); drawMap(mn, mini.width / d2, mini.height / d2, { mini: true });
    drawVideo();
    uiT += dt; if (uiT > 0.2) { uiT = 0; ui(); }
  }

  SAX.sim = { reset, S, modeName, cmd, inject, motorMode, ALT, start() { reset(); requestAnimationFrame(loop); }, HOME, SITES, fmtT, enuLL: (x, y) => P.enuToLL(SITES[S.scen][0], SITES[S.scen][1], x - HOME.x, HOME.y - y) };
})();

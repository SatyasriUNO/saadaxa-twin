/* SAADAXA digital twin — UI wiring. Shared settings live in SAX.ui so the 3D twin, physics cards
   and live mission all compute from the same values. */
{
  const P = SAX.P, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  SAX.ui = { FM: 0.62, eta: 0.80, drift: 1.4, dTmin: 1.5, truth: true, thermal: false, prop: 15, elev: 20, tC: 27, dod: 0.8 };
  const U = SAX.ui;
  const kg = g => (g / 1000).toFixed(2) + ' kg';

  /* ---------------- shared computations ---------------- */
  function state(payload) {
    const tot = P.totals({ payload });
    const rho = P.rho(U.elev, U.tC), hv = P.hover(tot.m, U.prop, rho, U.FM, U.eta);
    const Pt = hv.total + tot.avionics;
    return { tot, rho, hv, Pt, end: P.endurance(444, U.dod, Pt) };
  }

  /* ---------------- legend + decisions ---------------- */
  $('glegend').innerHTML = Object.values(SAX.GROUPS).map(g => `<span><i style="background:${g.col}"></i>${esc(g.name.split(' — ')[0].replace(' (on hub)', ''))}</span>`).join('');
  $('decisions').innerHTML = [
    ['Flight controller', 'Pixhawk 2.4.8 (patent) — budget said Pixhawk 6C'],
    ['Motors / ESCs', '650 KV + 30 A BLHeli32 (patent) — budget said 3515 400 KV + 40 A'],
    ['GNSS', 'RTK (patent) — budget said Holybro M10 standard GPS'],
    ['Thermal camera', 'Waveshare LWIR 160×120 (your choice) — replaces SC6700/Boson+ and budget Lepton 3.5'],
    ['Batteries', 'Two Tattu 6S 10 Ah in parallel on board (your choice) — patent assumed one'],
    ['Frame / props', 'Tarot 680 PRO at 680 mm (patent) with 15″ props (patent + budget)']
  ].map(d => `<div><b>${esc(d[0])}</b>${esc(d[1])}</div>`).join('');

  /* ---------------- parts table ---------------- */
  function powerOf(p, st) {
    if (p.p === 'hover') return st.hv.total / 6;
    if (p.p === 'bec') return st.tot.becLoss;
    return p.p;
  }
  function renderTable() {
    const st = state(U.payload ?? 200);
    let rows = '', mSum = 0, pSum = 0;
    Object.entries(SAX.GROUPS).forEach(([gk, g]) => {
      const ps = SAX.PARTS.filter(p => p.g === gk); if (!ps.length) return;
      rows += `<tr class="grp"><td colspan="8"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${g.col};margin-right:8px"></i>${esc(g.name)}</td></tr>`;
      ps.forEach(p => {
        const m = p.id === 'aid' ? p.m + (U.payload ?? 200) : p.m, mt = m * p.qty, pw = powerOf(p, st) * (p.p === 'hover' ? p.qty : p.qty);
        mSum += mt; pSum += pw;
        rows += `<tr class="part" data-id="${p.id}"><td><b>${esc(p.name)}</b></td><td>${esc(p.model)}</td><td class="r">${p.qty}</td><td class="r c-${p.conf}">${m} g</td><td class="r">${mt} g</td><td class="r">${pw ? pw.toFixed(1) + ' W' : '—'}</td><td>${esc(p.iface || '—')}</td><td style="color:var(--dim);font-size:14px">${esc(p.src)}</td></tr>`;
      });
    });
    $('ptab').tBodies[0].innerHTML = rows;
    $('ptab').tFoot.innerHTML = `<tr><td>Total (hover)</td><td>All-up weight and electrical power at hover</td><td></td><td></td><td class="r">${(mSum / 1000).toFixed(2)} kg</td><td class="r">${pSum.toFixed(0)} W</td><td colspan="2" style="color:var(--dim)">Includes BEC loss ${st.tot.becLoss.toFixed(1)} W</td></tr>`;
  }
  $('ptab').addEventListener('click', e => { const tr = e.target.closest('tr.part'); if (tr) { twin && twin.select(tr.dataset.id); document.getElementById('twin').scrollIntoView(); } });

  /* ---------------- 3D twin + totals ---------------- */
  const groupOf = { motor: 'frame', esc: 'frame', prop: 'frame', frame: 'frame', pod: 'struct', damp: 'struct', wire: 'struct' };
  function pick(pid) {
    const p = SAX.PARTS.find(q => q.id === pid);
    if (!p) { $('pinfo').innerHTML = '<h3>Pick a part</h3><p>Click anything on the model to see its mass, power, interface and source.</p>'; $('callout').style.display = 'none'; return; }
    const st = state(U.payload), m = p.id === 'aid' ? p.m + U.payload : p.m, pw = powerOf(p, st);
    const conf = { ds: 'datasheet / store listing', est: 'engineering estimate', calc: 'calculated' }[p.conf];
    $('pinfo').innerHTML = `<h3>${esc(p.name)}</h3><p style="color:var(--ink)">${esc(p.model)}</p>
      <dl class="kv" style="margin-top:10px"><dt>Quantity</dt><dd>${p.qty}</dd><dt>Mass</dt><dd>${m} g${p.qty > 1 ? ' × ' + p.qty + ' = ' + m * p.qty + ' g' : ''}</dd>
      <dt>Power</dt><dd>${pw ? pw.toFixed(1) + ' W' + (p.qty > 1 ? ' each' : '') : '—'}</dd><dt>Interface</dt><dd style="text-align:right;font-family:inherit;font-size:14px">${esc(p.iface || '—')}</dd>
      <dt>Group</dt><dd style="font-family:inherit;font-size:14px">${esc(SAX.GROUPS[p.g].name)}</dd></dl>
      ${p.note ? `<p style="font-size:14px">${esc(p.note)}</p>` : ''}<div class="src">Source: ${esc(p.src)} · mass is ${conf}</div>`;
    $('callout').textContent = `${p.name} · ${m * p.qty} g`; $('callout').style.display = 'block';
    selected = pid;
  }
  let selected = null, twin = null;
  try {
    twin = SAX.Twin3D($('view3d'), pick);
    const xl = $('xlabels'), names = Object.fromEntries(SAX.PARTS.map(p => [p.id, p.name.replace(' ×6', '')]));
    twin.onFrame = () => {
      if (twin.mode() === 'exploded') { const L = twin.projectAll(); const kept = []; xl.innerHTML = L.filter(l => names[l.pid] && l.pid !== 'wire' && l.pid !== 'damp').sort((a, b) => a.y - b.y).filter(l => { if (kept.some(k => Math.abs(k.y - l.y) < 24 && Math.abs(k.x - l.x) < 150)) return false; kept.push(l); return true; }).map(l => `<span style="left:${l.x.toFixed(0)}px;top:${l.y.toFixed(0)}px">${esc(names[l.pid])}</span>`).join(''); }
      else if (xl.innerHTML) xl.innerHTML = '';
      if (!selected) return; const s = twin.project(selected); if (s && s.z < 1) { const c = $('callout'); c.style.left = s.x + 'px'; c.style.top = s.y + 'px'; } };
  } catch (err) { $('view3d').insertAdjacentHTML('beforeend', `<p style="padding:60px 20px">3D view needs WebGL: ${esc(err.message)}</p>`); }
  $('vmodes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || !twin) return; [...$('vmodes').children].forEach(x => x.classList.toggle('on', x === b)); twin.setMode(b.dataset.m); });
  $('vviews').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && twin) twin.view(b.dataset.v); });
  $('spin').addEventListener('click', e => { e.target.classList.toggle('on'); twin && twin.setSpin(e.target.classList.contains('on')); });

  function updTotals() {
    const st = state(U.payload);
    $('t-auw').textContent = st.tot.m.toFixed(2) + ' kg';
    $('t-hov').textContent = st.hv.total.toFixed(0) + ' W';
    $('t-end').textContent = st.end.toFixed(0) + ' min';
    $('t-avi').textContent = st.tot.avionics.toFixed(0) + ' W';
    const cg = st.tot.cg;
    $('t-cg').textContent = `x ${(cg[0] * 1000).toFixed(1)} · z ${(cg[2] * 1000).toFixed(1)} · ${(-cg[1] * 1000).toFixed(0)} mm below`;
    $('t-cgx').style.left = `calc(50% + ${Math.max(-48, Math.min(48, cg[0] * 1000 * 2.4))}%)`;
    twin && twin.setCG(cg);
    if (selected) pick(selected);
  }
  $('t-pay').addEventListener('input', e => { U.payload = +e.target.value; SAX.S.payload = U.payload; $('t-payv').textContent = U.payload + ' g'; refresh(); });
  U.payload = 200;

  /* ---------------- landing gear + Vivaldi sizing ---------------- */
  const aidP = SAX.PARTS.find(q => q.id === 'aid'), vivP = SAX.PARTS.find(q => q.id === 'vivaldi');
  function gearOut() {
    const drop = SAX.FRAME.gear, ground = -0.02 - drop - 0.024, payBottom = aidP.pos[1] - aidP.size[1] / 2;
    const clr = (payBottom - ground) * 1000, half = 0.09 + drop * 0.32, cg = P.totals({ payload: U.payload }).cg, hcg = cg[1] - ground;
    const tip = Math.atan(half / hcg) * 180 / Math.PI;   // static tip-over angle sideways on a slope
    $('g-out').innerHTML = `<div><small>Payload ground clearance</small><b class="${clr < 20 ? 'bad' : clr < 50 ? 'warn' : 'ok'}">${clr.toFixed(0)} mm</b></div><div><small>CG height above ground</small><b>${(hcg * 1000).toFixed(0)} mm</b></div><div><small>Skid track width</small><b>${(half * 2000).toFixed(0)} mm</b></div><div><small>Tip-over angle (side)</small><b class="${tip < 25 ? 'bad' : tip < 35 ? 'warn' : 'ok'}">${tip.toFixed(0)}°</b></div>`;
  }
  $('g-leg').addEventListener('input', e => { SAX.FRAME.gear = +e.target.value; $('g-legv').textContent = (SAX.FRAME.gear * 1000).toFixed(0) + ' mm'; twin && twin.setGear(SAX.FRAME.gear); gearOut(); });
  $('g-legv').textContent = (SAX.FRAME.gear * 1000).toFixed(0) + ' mm';
  function vivUpdate(rebuild) {
    const V0 = SAX.VIV, r = P.vivaldi(V0.L, V0.H, V0.sub);
    vivP.pos = [-0.135 - V0.L / 2, -0.08 - V0.H / 2, 0]; vivP.m = Math.round(r.mass);
    vivP.model = `865 MHz end-fire, ${(V0.L * 1000).toFixed(0)}×${(V0.H * 1000).toFixed(0)} mm on ${r.sub.name}`;
    $('v-Lv').textContent = (V0.L * 1000).toFixed(0) + ' mm'; $('v-Hv').textContent = (V0.H * 1000).toFixed(0) + ' mm';
    const n = +$('lr-n').value, sens = SAX.LORA.sens[9], rW = P.range(22, 2.15, 2.15, sens, n, 10), rV = P.range(22, r.gain, 2.15, sens, n, 10);
    $('v-out').innerHTML = `<div><small>Lowest usable frequency</small><b class="${r.ok ? 'ok' : 'bad'}">${(r.fLow / 1e6).toFixed(0)} MHz</b></div><div><small>Works at 865 MHz?</small><b class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'Yes' : 'No — too small'}</b></div><div><small>Gain (est.)</small><b>${r.gain.toFixed(1)} dBi</b></div><div><small>Mass</small><b>${r.mass.toFixed(0)} g</b></div><div style="grid-column:span 2"><small>LoRa range vs plain whip (n = ${n})</small><b class="${rV > rW ? 'ok' : 'bad'}">${(rV / 1000).toFixed(2)} km vs ${(rW / 1000).toFixed(2)} km</b></div>`;
    const g = $('lr-g'); if (Math.abs(+g.value - r.gain) > 0.05) { g.value = r.gain.toFixed(1); $('lr-gv').textContent = (+g.value).toFixed(1) + ' dBi'; }
    if (rebuild && twin) twin.rebuild('vivaldi');
  }
  ['v-L', 'v-H'].forEach(id => $(id).addEventListener('input', e => { SAX.VIV[id === 'v-L' ? 'L' : 'H'] = +e.target.value; vivUpdate(true); refresh(); }));
  $('v-sub').addEventListener('change', e => { SAX.VIV.sub = e.target.value; vivUpdate(true); refresh(); });

  /* ---------------- flight height, conditions, failures ---------------- */
  function planOut() {
    const S0 = SAX.S, sc = SAX.SCEN[S0.scen], h = SAX.sim.ALT(), sp = P.foot(h, SAX.SENS.lwir.hfov) * 0.8, mx = P.mixed(h, 1, 34, S0.night ? sc.amb - 6 : sc.amb);
    const len = (S0.path || []).reduce((a, q, i, arr) => i ? a + Math.hypot(q.x - arr[i - 1].x, q.y - arr[i - 1].y) : a, 0);
    const pxR = P.pxOn(h, SAX.SENS.rgb);
    $('altv').textContent = h + ' m'; $('windv').textContent = `+${S0.windX} m/s (total ${sc.wind + S0.windX})`;
    $('plan').innerHTML = `<div><small>LWIR swath / strip spacing</small><b>${P.foot(h, SAX.SENS.lwir.hfov).toFixed(0)} / ${sp.toFixed(0)} m</b></div><div><small>Person in RGB</small><b class="${pxR < 10 ? 'bad' : 'ok'}">${pxR.toFixed(0)} px</b></div><div><small>Thermal contrast ΔT</small><b class="${mx.dT > U.dTmin ? 'ok' : 'bad'}">${mx.dT >= 0 ? '+' : ''}${mx.dT.toFixed(1)} °C</b></div><div><small>Search path</small><b>${(len / 1000).toFixed(2)} km · ${(len / sc.speed / 60).toFixed(0)} min</b></div>${h > 120 ? '<div style="grid-column:span 2" class="bad">Above the 120 m DGCA limit</div>' : ''}`;
  }
  $('alt').addEventListener('input', e => { SAX.S.altSet = +e.target.value; if (SAX.S.d.state === 'idle') SAX.sim.reset(); planOut(); });
  $('wind').addEventListener('input', e => { SAX.S.windX = +e.target.value; planOut(); });
  $('tg-night').addEventListener('click', e => { const el = $('tg-night'), on = !el.classList.contains('on'); el.classList.toggle('on', on); el.setAttribute('aria-checked', on); SAX.S.night = on; planOut(); });
  $('faults').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; SAX.sim.inject(b.dataset.f, b.dataset.i !== undefined ? +b.dataset.i : undefined); });
  SAX.twinFault = f => { if (!twin) return; const S0 = SAX.S; twin.setFaults({ motors: f.motors, parts: [f.d435 && 'd435', f.lwir && 'lwir', f.servo && 'servo', f.packB && 'battB', S0.piDown > 0 && 'pi'].filter(Boolean) }); };
  let lastPi = 0;
  setInterval(() => {
    const S0 = SAX.S; if (!S0.fault) return;
    document.querySelectorAll('#faults [data-f]').forEach(b => { const k = b.dataset.f; b.classList.toggle('on', k === 'motor' ? S0.fault.motors.includes(+b.dataset.i) : k === 'pi' ? S0.piDown > 0 : !!S0.fault[k]); });
    const pi = S0.piDown > 0 ? 1 : 0; if (pi !== lastPi) { lastPi = pi; SAX.twinFault(S0.fault); }
  }, 300);

  /* ---------------- physics cards ---------------- */
  const bind = (id, key, fmt, after) => { const el = $(id), out = $(id + 'v'); const f = () => { if (key) U[key] = +el.value; if (out) out.textContent = fmt(+el.value); after && after(+el.value); }; el.addEventListener('input', () => { f(); refresh(); }); f(); return el; };
  bind('hv-prop', 'prop', v => v + '″'); bind('hv-fm', 'FM', v => v.toFixed(2)); bind('hv-eta', 'eta', v => v.toFixed(2));
  bind('hv-el', 'elev', v => v + ' m'); bind('hv-t', 'tC', v => v + ' °C'); bind('hv-dod', 'dod', v => Math.round(v * 100) + ' %');
  const opH = bind('op-h', null, v => v + ' m'); const lrPl = bind('lr-pl', null, v => v + ' B'); const lrN = bind('lr-n', null, v => v.toFixed(1)); const lrG = bind('lr-g', null, v => v + ' dBi');
  $('lr-sf').addEventListener('change', refresh);
  const irH = bind('ir-h', null, v => v + ' m'); const irG = bind('ir-g', null, v => v + ' °C'); const irS = bind('ir-s', null, v => Math.round(v * 100) + ' %'); bind('ir-t', 'dTmin', v => v.toFixed(1) + ' °C');
  bind('en-d', 'drift', v => v.toFixed(1) + ' %'); const enLa = bind('en-la', null, v => v.toFixed(1) + '° N'); const enE = bind('en-e', null, v => v + ' m'); const enN = bind('en-n', null, v => v + ' m');
  const outs = (id, arr) => { $(id).innerHTML = arr.map(a => `<div><small>${a[0]}</small><b class="${a[2] || ''}">${a[1]}</b></div>`).join(''); };
  const fig = id => $(id);

  function drawHover() {
    const st = state(U.payload), sep = SAX.FRAME.wheelbase / 2 * 1000, D = U.prop * 25.4, ov = D - sep;
    const I = st.hv.Pe / 22.2;
    outs('hv-out', [['All-up weight', st.tot.m.toFixed(2) + ' kg'], ['Thrust per rotor', (st.hv.T / 9.80665 * 1000).toFixed(0) + ' g'], ['Hover power', st.hv.total.toFixed(0) + ' W'], ['Current per motor', I.toFixed(1) + ' A', I > 30 ? 'bad' : ''], ['Endurance', st.end.toFixed(1) + ' min'], ['Air density', st.rho.toFixed(3) + ' kg/m³'], ['Disk loading', st.hv.diskLoad.toFixed(0) + ' N/m²'], ['Prop overlap', ov > 0 ? ov.toFixed(0) + ' mm' : 'none', ov > 0 ? 'warn' : 'ok']]);
    const xs = [], two = [], one = [];
    for (let g2 = 0; g2 <= 1000; g2 += 50) {
      xs.push(g2);
      const t2 = P.totals({ payload: g2 }), rho = st.rho;
      const p2 = P.hover(t2.m, U.prop, rho, U.FM, U.eta).total + t2.avionics; two.push(P.endurance(444, U.dod, p2));
      const p1 = P.hover(t2.m - 1.4, U.prop, rho, U.FM, U.eta).total + t2.avionics; one.push(P.endurance(222, U.dod, p1));
    }
    SAX.chart(fig('hv-fig'), { x: xs, xl: 'Aid payload (g)', yl: 'Endurance (min)', series: [{ y: two, c: '#ff7a1a', n: 'Two packs (444 Wh)' }, { y: one, c: '#6aa8ff', n: 'One pack (222 Wh)', dash: 1 }], marks: [{ x: U.payload, y: st.end, c: '#ff7a1a' }], ymin: 0 });
    const one0 = P.hover(st.tot.m - 1.4, U.prop, st.rho, U.FM, U.eta).total + st.tot.avionics;
    $('hv-note').innerHTML = `The patent's 348 W hover figure fits one pack and a lighter build. With both packs this build needs <b>${st.Pt.toFixed(0)} W</b> (one pack: ${one0.toFixed(0)} W). Two packs still fly longer: ${st.end.toFixed(0)} vs ${P.endurance(222, U.dod, one0).toFixed(0)} min. ${ov > 0 ? `Neighbouring motors are ${sep.toFixed(0)} mm apart, so ${U.prop}″ blades overlap by ${ov.toFixed(0)} mm.` : `${U.prop}″ blades clear each other (${(-ov).toFixed(0)} mm gap).`}`;
  }
  function drawOptics() {
    const h = +opH.value, S2 = SAX.SENS, sp = P.foot(h, S2.lwir.hfov) * 0.8;
    outs('op-out', [['RGB swath', P.foot(h, S2.rgb.hfov).toFixed(1) + ' m'], ['Depth swath', P.foot(h, S2.depth.hfov).toFixed(1) + ' m'], ['LWIR swath', P.foot(h, S2.lwir.hfov).toFixed(1) + ' m'], ['RGB GSD', (P.gsd(h, S2.rgb) * 100).toFixed(1) + ' cm/px'], ['LWIR GSD', (P.gsd(h, S2.lwir) * 100).toFixed(1) + ' cm/px'], ['Person in RGB', P.pxOn(h, S2.rgb).toFixed(0) + ' px', P.pxOn(h, S2.rgb) < 10 ? 'warn' : 'ok'], ['Person in LWIR', P.pxOn(h, S2.lwir).toFixed(1) + ' px', P.pxOn(h, S2.lwir) < 2 ? 'bad' : P.pxOn(h, S2.lwir) < 4 ? 'warn' : 'ok'], ['Strip spacing', sp.toFixed(1) + ' m']]);
    const xs = [], a = [], b = []; for (let x = 5; x <= 60; x += 1) { xs.push(x); a.push(P.pxOn(x, S2.rgb)); b.push(P.pxOn(x, S2.lwir) * 5); }
    SAX.chart(fig('op-fig'), { x: xs, xl: 'Altitude (m)', yl: 'Pixels across a person', series: [{ y: a, c: '#e8ecee', n: 'RGB' }, { y: b, c: '#ff7a1a', n: 'LWIR ×5' }], hlines: [{ v: 10, c: '#7dd99a', t: 'RGB detector needs ~10 px' }], marks: [{ x: h, y: P.pxOn(h, S2.rgb), c: '#e8ecee' }], ymin: 0, ymax: 80 });
  }
  function drawDepth() {
    outs('dp-out', [['Error at 3 m', (P.depthErr(3) * 100).toFixed(1) + ' cm', 'ok'], ['Error at 10 m', (P.depthErr(10) * 100).toFixed(0) + ' cm', 'warn'], ['Error at 20 m', P.depthErr(20).toFixed(2) + ' m', 'bad'], ['Error at 30 m', P.depthErr(30).toFixed(2) + ' m', 'bad']]);
    const xs = [], y = []; for (let z = 0.5; z <= 30; z += 0.5) { xs.push(z); y.push(P.depthErr(z)); }
    SAX.chart(fig('dp-fig'), { x: xs, xl: 'Distance (m)', yl: 'RMS depth error (m)', series: [{ y, c: '#3fc1b0', n: 'D435i stereo depth' }], bands: [[0.5, 10, '#3fc1b0']], hlines: [{ v: 0.3, c: '#f2b84b', t: '0.3 m obstacle limit (landing)' }], marks: [{ x: 10, y: P.depthErr(10), c: '#f2b84b' }, { x: 30, y: P.depthErr(30), c: '#ff5a4f' }], ymin: 0, ymax: 3.5 });
  }
  function drawLora() {
    const pl = +lrPl.value, sf = +$('lr-sf').value, n = +lrN.value, gv = +lrG.value, sens = SAX.LORA.sens[sf];
    const toa = P.toa(pl, sf), rW = P.range(22, 2.15, 2.15, sens, n, 10), rV = P.range(22, gv, 2.15, sens, n, 10);
    outs('lr-out', [['Time on air', (toa * 1000).toFixed(0) + ' ms'], ['Bit rate', (P.bitrate(sf) / 1000).toFixed(2) + ' kb/s'], ['Packets / min', Math.floor(60 / toa)], ['Sensitivity', sens + ' dBm'], ['Range, whip', (rW / 1000).toFixed(2) + ' km'], ['Range, Vivaldi', (rV / 1000).toFixed(2) + ' km', 'ok'], ['Range gain', '×' + (rV / rW).toFixed(2)], ['Video at 1 Mb/s?', 'No — ' + Math.round(1e6 / P.bitrate(sf)) + '× too slow', 'bad']]);
    const xs = []; const s7 = [], s9 = [], s12 = []; for (let b = 10; b <= 240; b += 10) { xs.push(b); s7.push(P.toa(b, 7)); s9.push(P.toa(b, 9)); s12.push(P.toa(b, 12)); }
    SAX.chart(fig('lr-fig'), { x: xs, xl: 'Payload (bytes)', yl: 'Time on air (s)', series: [{ y: s7, c: '#7dd99a', n: 'SF7' }, { y: s9, c: '#f2b84b', n: 'SF9 (patent)' }, { y: s12, c: '#ff5a4f', n: 'SF12' }], marks: [{ x: pl, y: P.toa(pl, sf), c: '#e8ecee' }], ymin: 0, ymax: 4 });
  }
  function drawIR() {
    const h = +irH.value, Tg = +irG.value, sk = +irS.value, mx = P.mixed(h, sk, 34, Tg);
    const det = mx.dT > U.dTmin;
    outs('ir-out', [['Person fills', (mx.f * 100).toFixed(0) + ' % of a pixel'], ['Ground reads', mx.Tg.toFixed(1) + ' °C'], ['Person pixel reads', mx.Tp.toFixed(1) + ' °C'], ['Contrast ΔT', (mx.dT >= 0 ? '+' : '') + mx.dT.toFixed(1) + ' °C', det ? 'ok' : 'bad'], ['Detectable?', det ? 'Yes' : 'No', det ? 'ok' : 'bad'], ['Skin peak λ', P.wien(307).toFixed(2) + ' µm'], ['Fire 600 °C peak λ', P.wien(873).toFixed(2) + ' µm'], ['Patent 35–38 °C test', mx.f > 0.9 ? 'Ambiguous (±3.5 °C)' : 'Fails (mixed pixel)', mx.f > 0.9 ? 'warn' : 'bad']]);
    const xs = [], a = [], b = [], c = []; for (let x = 5; x <= 60; x += 1) { xs.push(x); a.push(P.mixed(x, sk, 34, Tg).dT); b.push(P.mixed(x, sk, 34, 20).dT); c.push(P.mixed(x, sk, 34, 45).dT); }
    SAX.chart(fig('ir-fig'), { x: xs, xl: 'Altitude (m)', yl: 'Apparent ΔT (°C)', series: [{ y: a, c: '#ff7a1a', n: `Ground ${Tg} °C` }, { y: b, c: '#6aa8ff', n: 'Ground 20 °C', dash: 1 }, { y: c, c: '#ff5a4f', n: 'Ground 45 °C', dash: 1 }], hlines: [{ v: U.dTmin, c: '#7dd99a', t: 'detect threshold' }, { v: 0, c: '#6b777e', t: '' }], marks: [{ x: h, y: mx.dT, c: '#ff7a1a' }], ymin: -6, ymax: 14 });
    $('ir-note').innerHTML = `At ${h} m one LWIR pixel covers ${(P.gsd(h, SAX.SENS.lwir) * 100).toFixed(0)} cm, so a person is ${mx.f < 1 ? 'smaller than one pixel and gets averaged with the ground' : 'larger than a pixel'}. ${Tg > 33 ? '<b>The ground is warmer than skin, so the person looks cooler than the ground</b> — a "warm blob" rule fails here (wildfire, sun-baked rubble).' : 'Cool ground helps: people stand out as warm blobs.'} The Waveshare's ±3.5 °C accuracy is wider than the patent's 35–38 °C band, so that band cannot be checked reliably.`;
  }
  function drawEnu() {
    const la = +enLa.value, E = +enE.value, N = +enN.value, r = P.enuToLL(la, 77.6, E, N), dist = Math.hypot(E, N);
    outs('en-out', [['Meridian radius M', (r.M / 1000).toFixed(1) + ' km'], ['Prime vertical Nᵥ', (r.Nv / 1000).toFixed(1) + ' km'], ['Latitude', r.lat.toFixed(7) + '°'], ['Longitude', r.lon.toFixed(7) + '°'], ['Distance flown', dist.toFixed(0) + ' m'], ['Drift at that distance', (dist * U.drift / 100).toFixed(1) + ' m', dist * U.drift / 100 > 3 ? 'warn' : 'ok']]);
    const xs = [], y = [], y2 = []; for (let d = 0; d <= 600; d += 10) { xs.push(d); y.push(d * U.drift / 100); y2.push((d % 250) * U.drift / 100); }
    SAX.chart(fig('en-fig'), { x: xs, xl: 'Distance flown without GPS (m)', yl: 'Position error (m)', series: [{ y, c: '#ff5a4f', n: 'No re-anchor', dash: 1 }, { y: y2, c: '#6aa8ff', n: 'GPS returns every 250 m' }], hlines: [{ v: 3, c: '#f2b84b', t: '3 m server dedup radius' }], marks: [{ x: Math.min(600, dist), y: Math.min(600, dist) * U.drift / 100, c: '#e8ecee' }], ymin: 0 });
  }

  /* ---------------- modes matrix ---------------- */
  const MODES = [
    { gps: 1, wifi: 1, lora: 1, t: 'GPS on · Wi-Fi on', items: ['RTK GNSS is primary; ORB-SLAM3 runs in warm standby.', 'Wi-Fi carries H.264 video, Opus voice (32 kb/s) and 2 Hz telemetry.', 'LoRa idle; ground heartbeat over Wi-Fi.', 'Pins accurate to centimetres + ray-cast error (~0.5 m at 30 m).'] },
    { gps: 0, wifi: 1, lora: 1, t: 'GPS off · Wi-Fi on', items: ['HDOP > 5 or fix lost → last fix latched as ENU anchor.', 'ORB-SLAM3 displacement → lat/lon with the M, Nᵥ equations each cycle.', 'Video and voice still work; app shows "GPS lost — anchored SLAM".', 'Pins carry growing uncertainty (≈1.4 % of distance since anchor).'] },
    { gps: 1, wifi: 0, lora: 1, t: 'GPS on · Wi-Fi off', items: ['RSSI < −75 dBm for 3 checks (15 s) → LoRa mode.', 'Video and voice stop; only 24-byte packets (≈0.19 s on air at SF9).', 'Vivaldi antenna adds 4–7 dBi toward the ground node.', 'Ground heartbeat must travel over LoRa, or ArduCopter\'s 5 s GCS failsafe would trigger first.'] },
    { gps: 0, wifi: 0, lora: 1, t: 'GPS off · Wi-Fi off', items: ['Both fallbacks at once: anchored SLAM + LoRa.', 'Packets carry SLAM-derived lat/lon and drift estimate.', 'Server dedup (3 m) can split one person into two pins once drift passes 3 m.', 'Fly back toward known GPS coverage to re-anchor.'] },
    { gps: 1, wifi: 0, lora: 0, t: 'All links lost', items: ['No heartbeat on Wi-Fi or LoRa: 60 s watchdog starts.', 'At 60 s: climb to 40 m, return to launch, landing check, land.', 'Detections keep queuing on board and send when a link returns.', 'RC loss alone (> 2 s) also triggers RTL via FS_THR_ENABLE.'] }
  ];
  $('mx').innerHTML = MODES.map((m, i) => `<article data-i="${i}" tabindex="0"><h3>${esc(m.t)} <span class="pill ${m.gps ? 'p-g' : 'p-off'}">GPS</span><span class="pill ${m.wifi ? 'p-on' : 'p-off'}">Wi-Fi</span><span class="pill ${m.lora ? 'p-on' : 'p-off'}" style="${m.lora ? 'color:var(--lora);background:#33290f' : ''}">LoRa</span></h3><ul>${m.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`).join('');
  $('mx').addEventListener('click', e => { const a = e.target.closest('article'); if (!a) return; const m = MODES[+a.dataset.i]; setTg('gps', !!m.gps); setTg('wifi', !!m.wifi); setTg('lora', !!m.lora); $('live').scrollIntoView(); });

  /* ---------------- mission playbook ---------------- */
  function renderMissions() {
    $('ms').innerHTML = Object.entries(SAX.SCEN).map(([k, s]) => {
      const tot = P.totals({ payload: U.payload }), rho = P.rho(s.elev, s.amb), hv = P.hover(tot.m, U.prop, rho, U.FM, U.eta);
      const Pt = hv.total * (1 + 0.012 * s.wind * s.wind / 4) + tot.avionics, end = P.endurance(444, U.dod, Pt);
      const sp = P.foot(s.alt, SAX.SENS.lwir.hfov) * 0.8, ha = s.speed * sp * end * 60 * 0.8 / 1e4;
      const mxO = P.mixed(s.alt, 1, 34, s.amb), mxR = P.mixed(s.alt, 1, 34, s.sun, s.amb);
      const n = s.wifiRisk.startsWith('high') ? 2.9 : s.wifiRisk.startsWith('medium') ? 2.6 : 2.3, r75 = Math.pow(10, 65 / (10 * n));
      return `<article><h3>${esc(s.name)}</h3>
        <dl class="meta"><dt>Search</dt><dd>${esc(s.pattern)} at ${s.alt} m</dd><dt>Lead sensor</dt><dd>${esc(s.lead)}</dd><dt>GPS risk</dt><dd>${esc(s.gpsRisk)}</dd><dt>Wi-Fi risk</dt><dd>${esc(s.wifiRisk)}</dd><dt>Aid</dt><dd>${esc(s.aid)}</dd><dt>Hazards</dt><dd>${s.hazards.map(esc).join(' · ')}</dd></dl>
        <ol>${s.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        <div class="phys">ρ ${rho.toFixed(3)} kg/m³ · hover ${Pt.toFixed(0)} W (wind ${s.wind} m/s) · endurance ${end.toFixed(0)} min<br>strip ${sp.toFixed(1)} m · area per battery ≈ ${ha.toFixed(1)} ha (80 % on task)<br>LWIR ΔT person vs ${s.amb} °C ground: ${mxO.dT >= 0 ? '+' : ''}${mxO.dT.toFixed(1)} °C · vs ${s.sun} °C sunlit roof/rubble: ${mxR.dT >= 0 ? '+' : ''}${mxR.dT.toFixed(1)} °C<br>Wi-Fi −75 dBm reach ≈ ${r75.toFixed(0)} m (n = ${n}) → beyond that, LoRa</div>
        <p style="font-size:14px;margin-top:8px"><b>Rescuers receive:</b> ${esc(s.rescuers)}</p>
        <button class="btn" data-run="${k}">Run this mission live</button></article>`;
    }).join('');
  }
  $('ms').addEventListener('click', e => { const b = e.target.closest('[data-run]'); if (b) { setScen(b.dataset.run); $('live').scrollIntoView(); } });

  /* ---------------- live controls ---------------- */
  $('scen-tabs').innerHTML = Object.entries(SAX.SCEN).map(([k, s]) => `<button class="btn${k === 'flood' ? ' on' : ''}" data-s="${k}">${esc(s.name)}</button>`).join('');
  $('scen-tabs').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) setScen(b.dataset.s); });
  function setScen(k) { SAX.S.scen = k; SAX.S.altSet = null; $('alt').value = SAX.SCEN[k].alt; [...$('scen-tabs').children].forEach(x => x.classList.toggle('on', x.dataset.s === k)); SAX.sim.reset(); planOut(); }
  function setTg(name, on) {
    const el = $('tg-' + name); el.classList.toggle('on', on); el.setAttribute('aria-checked', on);
    if (name === 'truth') U.truth = on; else if (name === 'thermal') U.thermal = on; else SAX.S[name] = on;
  }
  ['gps', 'wifi', 'lora', 'truth', 'thermal'].forEach(n => { const el = $('tg-' + n); const fl = () => setTg(n, !el.classList.contains('on')); el.addEventListener('click', fl); el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fl(); } }); });
  $('spd').addEventListener('change', e => { SAX.S.speed = +e.target.value; });
  $('b-pause').addEventListener('click', e => { SAX.S.running = !SAX.S.running; e.target.textContent = SAX.S.running ? 'Pause sim' : 'Resume sim'; });
  $('b-reset').addEventListener('click', () => SAX.sim.reset());

  /* physics follows the selected scenario */
  SAX.drawPhysicsFor = k => {
    const s = SAX.SCEN[k];
    const setR = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new Event('input')); };
    setR('hv-el', s.elev); setR('hv-t', s.amb); setR('op-h', s.alt); setR('ir-h', s.alt); setR('ir-g', s.amb);
  };

  function refresh() { updTotals(); gearOut(); renderTable(); drawHover(); drawOptics(); drawDepth(); drawLora(); drawIR(); drawEnu(); renderMissions(); }
  let rq = 0; const refreshSoon = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(refresh); };
  vivUpdate(false);
  refresh();
  ['hv-fig', 'op-fig', 'dp-fig', 'lr-fig', 'ir-fig', 'en-fig'].forEach(id => new ResizeObserver(refreshSoon).observe($(id)));
  SAX.sim.start();
  planOut();
}

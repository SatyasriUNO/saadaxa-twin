/* SAADAXA digital twin — server twin + Android app twin.
   Both read the same simulation state (SAX.S); every command the app sends goes through SAX.sim.cmd,
   which the server console logs and the drone obeys. */
{
  const $ = id => document.getElementById(id), S = () => SAX.S;
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmtT = t => SAX.sim.fmtT(t);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= SERVER TWIN ================= */
  let svTab = 'con', selPk = null;
  $('sv-tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; svTab = b.dataset.t; [...$('sv-tabs').children].forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('.tabp').forEach(p => p.classList.toggle('on', p.id === 'sv-' + svTab)); update(true); });
  $('pk-list').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) { selPk = S().pk[+li.dataset.i]; update(true); } });
  const conEl = $('con');
  let conLen = -1, stick = true;
  conEl.addEventListener('scroll', () => { stick = conEl.scrollTop + conEl.clientHeight > conEl.scrollHeight - 30; });

  function renderConsole() {
    const c = S().con; if (c.length === conLen && c.length) return; conLen = c.length;
    conEl.innerHTML = c.slice(-160).map(l => `<div><span class="ts">${fmtT(l.t)}</span> <span class="lv ${l.lvl}">${l.lvl.padEnd(5)}</span> <span class="src">${esc(l.src)}</span> ${esc(l.msg)}</div>`).join('') || '<div class="dim">uvicorn running on http://0.0.0.0:8000 · waiting for mission start…</div>';
    if (stick) conEl.scrollTop = conEl.scrollHeight;
  }
  const FCOL = ['#6aa8ff', '#9aa6ad', '#3fc1b0', '#3fc1b0', '#f2b84b', '#7dd99a', '#c08cff', '#ff7a1a', '#e8ecee', '#9aa6ad', '#ff5a4f'];
  function renderPackets() {
    const pk = S().pk;
    $('pk-list').innerHTML = pk.slice(0, 14).map((p, i) => `<li data-i="${i}" class="${(selPk ? selPk === p : i === 0) ? 'on' : ''}"><b>#${p.seq}</b> ${fmtT(p.t)} <span class="via ${p.via}">${p.via === 'wifi' ? 'Wi-Fi' : 'LoRa'}</span><span>${p.merged ? 'merged → ' : '→ '}P${p.pin}</span></li>`).join('') || '<li class="dim">No survivor packets yet. Start the mission.</li>';
    const p = selPk && pk.includes(selPk) ? selPk : pk[0];
    if (!p) { $('pk-hex').innerHTML = ''; $('pk-fields').innerHTML = ''; $('pk-json').textContent = ''; $('pk-head').textContent = ''; return; }
    let k = 0, hex = '';
    p.fields.forEach((f, fi) => { for (let i = 0; i < f[1]; i++) { hex += `<span style="--c:${FCOL[fi]}" title="${f[0]}">${p.bytes[k].toString(16).padStart(2, '0').toUpperCase()}</span>`; k++; } });
    $('pk-head').textContent = `Packet #${p.seq} · ${p.bytes.length} bytes · via ${p.via === 'wifi' ? 'Wi-Fi (HTTP POST body)' : 'LoRa SF9/BW125'} · ${p.via === 'lora' ? (p.toa * 1000).toFixed(0) + ' ms on air · ' : ''}RSSI ${p.rssi.toFixed(0)} dBm`;
    $('pk-hex').innerHTML = hex;
    $('pk-fields').innerHTML = p.fields.map((f, fi) => `<tr><td><i style="background:${FCOL[fi]}"></i>${f[0]}</td><td class="r">${f[1]} B</td><td class="r mono">${f[2]}</td><td>${esc(f[3])}</td></tr>`).join('');
    const pin = S().pins.find(q => q.no === p.pin);
    $('pk-json').textContent = p.merged ? `// merged into existing pin P${p.pin} — server sends an update, not a new pin\n{"type":"survivor_update","id":"P${p.pin}","reports":${pin ? pin.n : '?'}}` : JSON.stringify(p.json, null, 1);
  }
  function renderDB() {
    const pins = S().pins;
    $('db-body').innerHTML = pins.map(p => { const ll = p.ll || SAX.sim.enuLL(p.est.x, p.est.y); return `<tr><td><b class="${p.pr === 'CRITICAL' ? 'crit' : ''}">P${p.no}</b></td><td><span class="pri ${p.pr}">${p.pr}</span></td><td>${esc(p.type)}</td><td class="r mono">${ll.lat.toFixed(6)}</td><td class="r mono">${ll.lon.toFixed(6)}</td><td class="r mono">±${p.unc.toFixed(1)} m</td><td>${esc(p.conf)}</td><td>${p.via === 'wifi' ? 'Wi-Fi' : 'LoRa'}</td><td class="r">${p.n}</td><td><span class="st ${p.status}">${p.status}</span></td><td class="r mono">${fmtT(p.at)}</td></tr>`; }).join('') || '<tr><td colspan="11" class="dim">Table survivors is empty.</td></tr>';
  }
  function spark(el, data, lo, hi, col, unit, thr) {
    const W = el.clientWidth || 260, H = 54; if (!data.length) { el.innerHTML = ''; return; }
    const X = i => i / Math.max(1, data.length - 1) * (W - 4) + 2, Y = v => H - 4 - (clamp(v, lo, hi) - lo) / (hi - lo) * (H - 10);
    let s = `<polyline points="${data.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`;
    if (thr !== undefined) s += `<line x1="0" x2="${W}" y1="${Y(thr)}" y2="${Y(thr)}" stroke="#ff5a4f" stroke-dasharray="4 4"/>`;
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = s;
    el.previousElementSibling.querySelector('b').textContent = data[data.length - 1].toFixed(0) + unit;
  }
  function renderHealth() {
    const s = S(), sr = s.series, c = s.cnt;
    spark($('hl-rssi'), sr.rssi, -100, -20, '#3fc1b0', ' dBm', -75); spark($('hl-lrssi'), sr.lrssi, -140, -30, '#f2b84b', ' dBm');
    spark($('hl-bat'), sr.bat, 0, 100, '#7dd99a', ' %', 20); spark($('hl-cpu'), sr.cpu, 0, 100, '#ff7a1a', ' %'); spark($('hl-temp'), sr.temp, 30, 90, '#ff5a4f', ' °C', 80);
    const kv = [['MAVLink msgs', Math.floor(c.mav).toLocaleString()], ['WebSocket pushes', Math.floor(c.ws).toLocaleString()], ['Packets via Wi-Fi', c.wifiP], ['Packets via LoRa', c.loraP], ['LoRa queue', s.loraQ.length], ['Dedup merges', c.merge], ['Survivor pins', s.pins.length], ['Heat-only alerts', s.heatOnly.length], ['Survivor bytes', c.bytes + ' B'], ['App clients', 2]];
    $('hl-kv').innerHTML = kv.map(k => `<div><small>${k[0]}</small><b>${k[1]}</b></div>`).join('');
  }

  /* ================= APP TWIN ================= */
  let apView = 'map', seenNotif = 0, seenAlert = 0, huT = 0, unread = 0;
  $('bnav').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; apView = b.dataset.v; [...$('bnav').children].forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + apView)); if (apView === 'surv') unread = 0; update(true); });
  document.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-cmd]'); if (!b || b.disabled) return;
    SAX.sim.cmd(b.dataset.cmd, b.dataset.id ? +b.dataset.id : undefined); update(true);
  });
  $('ap-hu').addEventListener('click', () => { $('bnav').querySelector('[data-v=surv]').click(); $('ap-hu').classList.remove('show'); });
  $('ap-cam').addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (!b) return; const th = b.dataset.cam === 'lwir'; [...$('ap-cam').children].forEach(x => x.classList.toggle('on', x === b)); const tg = $('tg-thermal'); if (tg.classList.contains('on') !== th) tg.click(); });

  function renderApp() {
    const s = S(), d = s.d, sc = SAX.SCEN[s.scen], bat = clamp(s.batWh / s.batMax * 100, 0, 100);
    const wifiUp = SAX.linkW(), est = { x: d.x + s.err.x, y: d.y + s.err.y }, ll = SAX.sim.enuLL(est.x, est.y);
    const now = new Date(); $('ap-clock').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const stTxt = { idle: 'Ready', crash: 'FALLING', crashed: 'Crashed', preflight: 'Pre-flight', takeoff: 'Take-off', survey: 'Searching', loiter: 'On target', hold: 'Paused', rtl: 'Returning', landed: 'Landed' }[d.state];
    $('ap-state').textContent = stTxt; $('ap-state').className = 'chip ' + ({ rtl: 'warn', hold: 'warn', landed: 'dim', idle: 'dim', crash: 'bad', crashed: 'bad' }[d.state] || 'ok');
    $('ap-net').textContent = wifiUp ? 'Wi-Fi' : s.lora ? 'LoRa' : 'No link'; $('ap-net').className = wifiUp ? 'ok' : s.lora ? 'warn' : 'bad';
    $('ap-banner').className = 'banner ' + (!s.gps && d.state !== 'idle' ? 'show' : ''); $('ap-banner').textContent = !s.gps ? `GPS lost — anchored SLAM, ±${Math.hypot(s.err.x, s.err.y).toFixed(1)} m` : '';
    // heads-up notification for new survivor pins
    if (s.notif.length > seenNotif) {
      const n = s.notif[s.notif.length - 1]; seenNotif = s.notif.length; if (apView !== 'surv') unread++;
      $('ap-hu').innerHTML = `<i class="${n.pr === 'CRITICAL' ? 'crit' : ''}"></i><div><b>Survivor P${n.no} · ${n.pr}</b><span>${esc(n.type)} · ${esc(n.conf)} · ±${n.unc.toFixed(1)} m</span></div>`;
      $('ap-hu').classList.add('show'); huT = performance.now();
    }
    if (s.alerts.length > seenAlert) {
      const a = s.alerts[s.alerts.length - 1]; seenAlert = s.alerts.length;
      $('ap-hu').innerHTML = `<i class="${a.sev === 'ok' ? '' : 'crit'}" style="${a.sev === 'warn' ? 'background:var(--lora)' : a.sev === 'ok' ? 'background:var(--ok)' : ''}"></i><div><b>${a.sev === 'ok' ? 'Recovered' : 'Drone alert'}</b><span>${esc(a.text)}</span></div>`;
      $('ap-hu').classList.add('show'); huT = performance.now();
    }
    if (performance.now() - huT > 4500) $('ap-hu').classList.remove('show');
    $('ap-badge').textContent = unread || ''; $('ap-badge').style.display = unread ? 'inline-block' : 'none';
    // map view
    $('ap-start').style.display = d.state === 'idle' ? 'block' : 'none';
    $('mc-nav').textContent = s.nav === 'gnss' ? 'GPS' : 'SLAM'; $('mc-nav').className = s.nav === 'gnss' ? 'ok' : 'warn';
    $('mc-bat').textContent = bat.toFixed(0) + ' %'; $('mc-alt').textContent = d.alt.toFixed(0) + ' m'; $('mc-pins').textContent = s.pins.length + ' pins';
    $('mc-ll').textContent = `${ll.lat.toFixed(6)}, ${ll.lon.toFixed(6)}`;
    // live view HUD
    $('hud-alt').textContent = d.alt.toFixed(0) + ' m'; $('hud-spd').textContent = (d.state === 'survey' || d.state === 'rtl' ? sc.speed : 0).toFixed(1) + ' m/s';
    $('hud-hdg').textContent = ((((-d.h * 180 / Math.PI) + 90) % 360 + 360) % 360).toFixed(0) + '°'; $('hud-bat').textContent = bat.toFixed(0) + ' %';
    $('ap-talk').disabled = !wifiUp || d.state === 'idle'; $('ap-talk').textContent = wifiUp ? 'Hold to talk · Opus 32 kb/s' : 'Voice needs Wi-Fi (LoRa is data-only)';
    // survivors list
    if (apView === 'surv' || $('ap-list').dataset.n !== String(s.pins.length + s.pins.map(p => p.status + p.n).join())) {
      $('ap-list').dataset.n = String(s.pins.length + s.pins.map(p => p.status + p.n).join());
      $('ap-list').innerHTML = s.pins.slice().reverse().map(p => { const q = p.ll || SAX.sim.enuLL(p.est.x, p.est.y); const dm = Math.hypot(p.est.x - SAX.sim.HOME.x, p.est.y - SAX.sim.HOME.y); return `<li class="${p.status}"><div class="lh"><b class="${p.pr === 'CRITICAL' ? 'crit' : ''}">P${p.no}</b><span class="pri ${p.pr}">${p.pr}</span><span class="st ${p.status}">${p.status}</span></div><div>${esc(p.type)} · ${esc(p.conf)}${p.n > 1 ? ` · seen ${p.n}×` : ''}</div><div class="mono">${q.lat.toFixed(6)}, ${q.lon.toFixed(6)} ±${p.unc.toFixed(1)} m</div><div class="dim">${dm.toFixed(0)} m from launch · via ${p.via === 'wifi' ? 'Wi-Fi' : 'LoRa'} · ${fmtT(p.at)}</div>${p.status === 'new' ? `<button data-cmd="dispatch" data-id="${p.no}">Dispatch rescue team</button>` : p.status === 'assigned' ? `<button data-cmd="rescued" data-id="${p.no}">Mark rescued</button>` : ''}</li>`; }).join('') || '<li class="empty">No survivors reported yet.<br>Pins appear here the moment the server accepts them.</li>';
    }
    // drone view
    const pw = s.pw;
    $('dr-batbar').style.width = bat.toFixed(0) + '%'; $('dr-batbar').style.background = bat < 20 ? 'var(--bad)' : bat < 40 ? 'var(--lora)' : 'var(--ok)';
    $('dr-bat').textContent = `${bat.toFixed(0)} % · ${pw ? (s.batWh / pw.P * 60).toFixed(0) : '–'} min`;
    $('dr-kv').innerHTML = [['State', stTxt], ['Power', pw ? pw.P.toFixed(0) + ' W' : '–'], ['Mass', pw ? pw.m.toFixed(2) + ' kg' : '–'], ['Navigation', s.nav === 'gnss' ? 'RTK GNSS' : `SLAM ±${Math.hypot(s.err.x, s.err.y).toFixed(1)} m`], ['Wi-Fi', s.wifi ? s.rssi.toFixed(0) + ' dBm' : 'off'], ['LoRa', s.lora ? s.lrssi.toFixed(0) + ' dBm' : 'off'], ['Payload', d.dropped ? 'released' : `${130 + s.payload} g on latch`], ['Pi 5', s.piDown > 0 ? `rebooting ${s.piDown.toFixed(0)} s` : `${s.cpu.toFixed(0)} % · ${s.temp.toFixed(0)} °C`], ['Motors', `${6 - s.fault.motors.length}/6 OK${s.fault.motors.length ? ' (#' + s.fault.motors.map(x => x + 1).join(', #') + ' failed)' : ''}`], ['Faults', [s.fault.d435 && 'RealSense', s.fault.lwir && 'LWIR', s.fault.servo && 'servo', s.fault.packB && 'pack B', s.piDown > 0 && 'Pi 5'].filter(Boolean).join(', ') || 'none']].map(k => `<div><small>${k[0]}</small><b>${esc(k[1])}</b></div>`).join('');
    const flying = !['idle', 'landed', 'preflight', 'crash', 'crashed'].includes(d.state);
    $('dr-start').disabled = d.state !== 'idle'; $('dr-pause').disabled = !(d.state === 'survey' || d.state === 'loiter'); $('dr-resume').disabled = d.state !== 'hold';
    $('dr-rtl').disabled = !flying || d.state === 'rtl'; $('dr-drop').disabled = !flying || d.dropped;
  }

  /* ================= MAIN ================= */
  function update(force) {
    renderConsole();
    if (svTab === 'pkt' || force) renderPackets();
    if (svTab === 'db' || force) renderDB();
    if (svTab === 'hl') renderHealth();
    renderApp();
    const d = S().d; $('b-start').disabled = d.state !== 'idle'; $('b-start').textContent = d.state === 'idle' ? 'Start mission' : d.state === 'preflight' ? 'Pre-flight…' : d.state === 'crashed' ? 'Crashed — press Reset' : d.state === 'landed' ? 'Landed — press Reset' : 'Mission running';
    $('sv-up').textContent = `uptime ${fmtT(S().t)} · ${S().con.length} log lines`;
  }
  $('b-start').addEventListener('click', () => SAX.sim.cmd('start'));
  SAX.ops = { update };
}

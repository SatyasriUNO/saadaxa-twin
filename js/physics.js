/* SAADAXA digital twin — physics engine (pure functions + chart helpers).
   Every number on the site that is not a datasheet value comes from a function here. */
window.SAX = window.SAX || {};
(function () {
  const g = 9.80665, R = 287.05, h = 6.62607e-34, c = 2.99792e8, kB = 1.380649e-23;
  const P = {};

  /* ---------- air ---------- */
  // ISA pressure with elevation, density from ideal gas at the given temperature
  P.rho = (elev, tC) => 101325 * Math.pow(1 - 2.25577e-5 * elev, 5.25588) / (R * (tC + 273.15));

  /* ---------- mass, CG, avionics power ---------- */
  const r = SAX.FRAME.armR;
  P.partPos = (p) => {
    if (p.pos === 'arms') return [0, 0.03, 0];      // 6 motors symmetric → centre, 3 cm above arm plane
    if (p.pos === 'armsMid') return [0, 0, 0];      // ESCs on the arms
    if (p.pos === 'props') return [0, 0.07, 0];
    return p.pos;
  };
  P.FIVE_V = ['pi', 'nvme', 'd435', 'lwir', 'wifi', 'amp', 'spk', 'lora', 'rx', 'flow', 'luna', 'servo'];
  P.totals = (opts) => {
    const pay = opts.payload, parts = SAX.PARTS;
    let m = 0, mx = 0, my = 0, mz = 0, pw = 0, five = 0;
    for (const p of parts) {
      const mass = (p.id === 'aid' ? (opts.dropped ? 0 : p.m + pay) : p.m) * p.qty / 1000;
      const [x, y, z] = P.partPos(p);
      m += mass; mx += mass * x; my += mass * y; mz += mass * z;
      if (typeof p.p === 'number') { pw += p.p * p.qty; if (P.FIVE_V.includes(p.id)) five += p.p * p.qty; }
    }
    const bec = five / 0.85 - five;                 // BEC conversion loss at 85 %
    pw += bec;
    return { m, cg: [mx / m, my / m, mz / m], avionics: pw, becLoss: bec, fiveV: five };
  };

  /* ---------- rotor momentum theory ---------- */
  // Ideal induced power per rotor  P_i = T^1.5 / sqrt(2 ρ A); shaft = P_i / FM; electrical = shaft / η
  P.hover = (mKg, propIn, rho, FM, eta, n = 6) => {
    const T = mKg * g / n, Rr = propIn * 0.0254 / 2, A = Math.PI * Rr * Rr;
    const Pi = Math.pow(T, 1.5) / Math.sqrt(2 * rho * A);
    const Pe = Pi / FM / eta;
    const vi = Math.sqrt(T / (2 * rho * A));
    return { T, A, Pi, Pe, total: Pe * n, vi, diskLoad: T / A };
  };
  P.endurance = (Wh, usable, watts) => Wh * usable / watts * 60;   // minutes

  /* ---------- Vivaldi antenna sizing ----------
     Lowest usable frequency: the slot mouth (≈0.8·H) must reach about half a guided wavelength:
       f_low ≈ c / (2 · 0.8H · √ε_eff),  ε_eff ≈ (ε_r + 1) / 2
     End-fire travelling-wave directivity estimate: D ≈ 8 · L / λ0  (est.; ~6.6 dBi for 200 mm, ~4.4 dBi for 120 mm at 865 MHz) */
  P.vivaldi = (L, H, subKey, f = 865e6) => {
    const sb = SAX.SUBSTRATES[subKey], eeff = (sb.er + 1) / 2, lam = c / f;
    const fLow = c / (2 * 0.8 * H * Math.sqrt(eeff));
    let gain = 10 * Math.log10(Math.max(1.64, 8 * L / lam));
    const ok = fLow <= f * 0.97;
    if (!ok) gain = Math.max(-3, gain - 20 * Math.log10(fLow / f) * 2);   // below cut-off: mismatch, poor radiation
    const mass = L * H * sb.t / 1000 * 1e6 * sb.rho + 5 + 8;             // board + copper/SMA + struts (g)
    return { fLow, gain, mass, ok, eeff, sub: sb };
  };

  /* ---------- optics ---------- */
  P.foot = (alt, fovDeg) => 2 * alt * Math.tan(fovDeg * Math.PI / 360);
  P.gsd = (alt, s) => P.foot(alt, s.hfov) / s.px;                  // m per pixel
  P.pxOn = (alt, s, size = 0.5) => size / P.gsd(alt, s);           // pixels across a 0.5 m shoulder width
  // Stereo depth RMS error: Δz = z² · subpixel / (f · b),  f in pixels
  P.depthErr = (z) => { const d = SAX.SENS.depth, f = (d.px / 2) / Math.tan(d.hfov * Math.PI / 360); return z * z * d.subpx / (f * d.baseline); };

  /* ---------- LoRa ---------- */
  // Semtech SX127x time-on-air (explicit header, CRC on)
  P.toa = (PL, sf = 9, bw = 125e3, cr = 1, pre = 8) => {
    const de = (sf >= 11 && bw <= 125e3) ? 1 : 0, Ts = Math.pow(2, sf) / bw;
    const nP = 8 + Math.max(Math.ceil((8 * PL - 4 * sf + 28 + 16) / (4 * (sf - 2 * de))) * (cr + 4), 0);
    return (pre + 4.25) * Ts + nP * Ts;
  };
  P.bitrate = (sf = 9, bw = 125e3, cr = 1) => sf * (bw / Math.pow(2, sf)) * (4 / (4 + cr));
  // Log-distance path loss with exponent n, referenced to free space at 1 m
  P.range = (txdBm, gt, gr, sens, n, margin, f = 865e6) => {
    const lam = c / f, fs1 = 20 * Math.log10(4 * Math.PI / lam);
    const budget = txdBm + gt + gr - sens - margin;
    return Math.pow(10, (budget - fs1) / (10 * n));
  };

  /* ---------- infrared (Planck) ---------- */
  P.B = (lamUm, TK) => { const l = lamUm * 1e-6; return 2 * h * c * c / Math.pow(l, 5) / (Math.exp(h * c / (l * kB * TK)) - 1); };
  P.band = (TK, a = 8, b = 14) => { let s = 0, n = 60, d = (b - a) / n; for (let i = 0; i < n; i++) s += P.B(a + (i + 0.5) * d, TK) * d * 1e-6; return s; };
  P.appT = (L) => { let lo = 150, hi = 1500; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (P.band(m) < L) lo = m; else hi = m; } return (lo + hi) / 2 - 273.15; };
  // Apparent temperature of the brightest LWIR pixel on a person (mixed pixel).
  // Person seen from above ≈ 0.15 m² × visible fraction (the rest is hidden by debris, water or cover).
  // Of the visible body ~35 % is skin at Th, ~65 % clothing between skin and air temperature.
  // Every surface also reflects (1−ε) of the surrounding air/sky radiance (taken at air temperature).
  P.mixed = (alt, visFrac, Thc, Tgc, Tairc = Tgc, epsH = 0.98, epsG = 0.92) => {
    const g2 = Math.pow(P.gsd(alt, SAX.SENS.lwir), 2), f = Math.min(1, 0.15 * visFrac / g2), skinFrac = 0.35;
    const K = 273.15, Ba = P.band(Tairc + K), Tcl = Tairc + 0.5 * (Thc - Tairc);
    const Lp = skinFrac * (epsH * P.band(Thc + K) + (1 - epsH) * Ba) + (1 - skinFrac) * (0.95 * P.band(Tcl + K) + 0.05 * Ba);
    const Lg = epsG * P.band(Tgc + K) + (1 - epsG) * Ba;
    const Tp = P.appT(f * Lp + (1 - f) * Lg), Tg = P.appT(Lg);
    return { f, Tp, Tg, dT: Tp - Tg };
  };
  // A small hot source (ember, lava) of ~1 m² seen in one pixel
  P.hotspot = (alt, Tc, Tgc) => { const g2 = Math.pow(P.gsd(alt, SAX.SENS.lwir), 2), f = Math.min(1, 1 / g2), K = 273.15; return P.appT(f * 0.95 * P.band(Tc + K) + (1 - f) * 0.92 * P.band(Tgc + K)); };
  P.wien = (TK) => 2897.77 / TK;

  /* ---------- GPS-denied ENU projection (patent eqs.) ---------- */
  P.enuToLL = (lat0, lon0, E, N) => {
    const a = 6378137.0, e2 = 0.00669437999014, ph = lat0 * Math.PI / 180, s = Math.sin(ph);
    const M = a * (1 - e2) / Math.pow(1 - e2 * s * s, 1.5), Nv = a / Math.sqrt(1 - e2 * s * s);
    return { lat: lat0 + (N / M) * 180 / Math.PI, lon: lon0 + (E / (Nv * Math.cos(ph))) * 180 / Math.PI, M, Nv };
  };

  SAX.P = P;

  /* ---------- tiny SVG line chart ---------- */
  SAX.chart = (el, cfg) => {
    const W = el.clientWidth || 320, H = el.clientHeight || 220, small = W < 420;
    const L = small ? 40 : 52, Rm = 14, T = 14, Bm = 34;
    const xs = cfg.x, xmin = cfg.xmin ?? Math.min(...xs), xmax = cfg.xmax ?? Math.max(...xs);
    let ymin = cfg.ymin, ymax = cfg.ymax;
    if (ymin === undefined || ymax === undefined) {
      const all = cfg.series.flatMap(s => s.y.filter(Number.isFinite));
      ymin = ymin ?? Math.min(0, ...all); ymax = ymax ?? Math.max(...all) * 1.08;
    }
    const X = v => L + (v - xmin) / (xmax - xmin) * (W - L - Rm);
    const Y = v => T + (1 - (Math.min(Math.max(v, ymin), ymax) - ymin) / (ymax - ymin)) * (H - T - Bm);
    const fmt = v => Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1);
    let s = '';
    const nt = small ? 3 : 5;
    for (let i = 0; i <= nt; i++) {
      const v = ymin + (ymax - ymin) * i / nt, y = Y(v);
      s += `<line x1="${L}" x2="${W - Rm}" y1="${y}" y2="${y}" class="gl"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="tk">${fmt(v)}</text>`;
    }
    for (let i = 0; i <= nt; i++) {
      const v = xmin + (xmax - xmin) * i / nt;
      s += `<text x="${X(v)}" y="${H - Bm + 16}" text-anchor="middle" class="tk">${fmt(v)}</text>`;
    }
    s += `<text x="${(L + W - Rm) / 2}" y="${H - 4}" text-anchor="middle" class="ax">${cfg.xl}</text>`;
    s += `<text x="12" y="${T + 2}" class="ax" transform="rotate(-90 12 ${T + 2})" text-anchor="end">${cfg.yl}</text>`;
    (cfg.bands || []).forEach(b => { s += `<rect x="${X(b[0])}" y="${T}" width="${X(b[1]) - X(b[0])}" height="${H - T - Bm}" fill="${b[2]}" opacity=".12"/>`; });
    (cfg.hlines || []).forEach(hl => { s += `<line x1="${L}" x2="${W - Rm}" y1="${Y(hl.v)}" y2="${Y(hl.v)}" stroke="${hl.c}" stroke-dasharray="5 4"/><text x="${W - Rm - 4}" y="${Y(hl.v) - 5}" text-anchor="end" class="tk" fill="${hl.c}">${hl.t}</text>`; });
    cfg.series.forEach(se => {
      const pts = xs.map((x, i) => Number.isFinite(se.y[i]) ? `${X(x).toFixed(1)},${Y(se.y[i]).toFixed(1)}` : null).filter(Boolean).join(' ');
      s += `<polyline points="${pts}" fill="none" stroke="${se.c}" stroke-width="2.2" ${se.dash ? 'stroke-dasharray="6 4"' : ''}/>`;
    });
    (cfg.marks || []).forEach(mk => { s += `<circle cx="${X(mk.x)}" cy="${Y(mk.y)}" r="4.5" fill="${mk.c}"/><line x1="${X(mk.x)}" x2="${X(mk.x)}" y1="${Y(mk.y)}" y2="${H - Bm}" stroke="${mk.c}" stroke-dasharray="2 3"/>`; });
    // legend
    let lx = L + 6;
    cfg.series.forEach(se => { if (!se.n) return; s += `<rect x="${lx}" y="${T + 4}" width="12" height="3" fill="${se.c}"/><text x="${lx + 16}" y="${T + 9}" class="lg">${se.n}</text>`; lx += 22 + se.n.length * (small ? 5.6 : 6.4); });
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = s;
  };
})();

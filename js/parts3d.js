/* SAADAXA digital twin — detailed component models.
   Each builder returns a THREE.Group centred on the part's position in data.js (metres; x fwd, y up, z right).
   Shapes and proportions follow the real parts; printed labels are drawn on canvas textures. */
window.SAX = window.SAX || {};
SAX.Parts3D = function (T, M) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const cylY = (r, h, mat, x = 0, y = 0, z = 0, seg = 24) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); return m; };
  const rod = (a, b, r, mat) => { const d = new T.Vector3().subVectors(b, a), L = d.length(); const m = new T.Mesh(new T.CylinderGeometry(r, r, L, 10), mat); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const tube = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2]))), 24, r, 8), mat);
  // box whose top (+y) face carries a printed texture; other faces plain
  const labelBox = (w, h, d, side, topMat, x = 0, y = 0, z = 0, faces = [2]) => { const mats = [side, side, side, side, side, side]; faces.forEach(f => { mats[f] = topMat; }); const m = new T.Mesh(new T.BoxGeometry(w, h, d), mats); m.position.set(x, y, z); return m; };
  const font = (px, w = 700) => `${w} ${px}px "IBM Plex Sans", Arial, sans-serif`;

  /* ---- shared materials ---- */
  const alu = M(0xa9b1b8, { metalness: 0.85, roughness: 0.32 }); alu.userData.fade = true;
  const steel = M(0xc8ccd0, { metalness: 0.9, roughness: 0.25 });
  const black = M(0x141618, { roughness: 0.55 }), blackGloss = M(0x0b0c0d, { roughness: 0.15, metalness: 0.3 });
  const gold = M(0xd4a640, { metalness: 0.9, roughness: 0.3 }), copper = M(0xb8652a, { metalness: 0.8, roughness: 0.35 });
  const red = M(0xc0281f, { roughness: 0.5 }), blk = M(0x1c1c1c, { roughness: 0.5 }), yellow = M(0xf2c21b, { roughness: 0.45 });
  const white = M(0xf1f1ee, { roughness: 0.5 });
  const cfTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const k = ((x + y) / 16) % 2; const gr = g.createLinearGradient(x, y, x + (k ? 16 : 0), y + (k ? 0 : 16)); gr.addColorStop(0, '#2c3034'); gr.addColorStop(0.5, '#3c4247'); gr.addColorStop(1, '#202326'); g.fillStyle = gr; g.fillRect(x + 1, y + 1, 14, 14); } }, [6, 6]);
  const cf = M(0xffffff, { map: cfTex, roughness: 0.35, metalness: 0.25 }); cf.userData.fade = true;
  const B = { cfTex, cf, alu, tex };

  /* ================= frame pieces ================= */
  B.motor = () => {
    const g = new T.Group(), bellM = M(0x5ec8d8, { metalness: 0.6, roughness: 0.3 }), baseM = M(0x2a2e33, { metalness: 0.6, roughness: 0.35 });
    g.add(box(0.05, 0.006, 0.05, alu, 0, 0.001, 0));                                  // arm clamp mount
    g.add(cylY(0.025, 0.009, baseM, 0, 0.0085, 0, 32));                                // stator base
    g.add(cylY(0.0205, 0.02, copper, 0, 0.022, 0, 24));                                // copper windings
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const post = box(0.006, 0.018, 0.004, bellM, Math.cos(a) * 0.0225, 0.025, Math.sin(a) * 0.0225); post.rotation.y = -a; g.add(post); }
    const capT = tex(128, 128, (c, w, h) => { c.fillStyle = '#5ec8d8'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); c.fillStyle = '#123'; for (let i = 0; i < 6; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 3); c.beginPath(); c.ellipse(0, -36, 9, 20, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#9aa'; c.beginPath(); c.arc(64, 64, 12, 0, 7); c.fill(); });
    const cap = new T.Mesh(new T.CylinderGeometry(0.0245, 0.0245, 0.004, 32), [bellM, M(0xffffff, { map: capT, metalness: 0.5, roughness: 0.3 }), bellM]); cap.position.y = 0.036; g.add(cap);
    g.add(cylY(0.0035, 0.014, steel, 0, 0.044, 0, 12));                               // shaft + prop adapter
    g.add(cylY(0.007, 0.006, M(0xc9a26a, { metalness: 0.8, roughness: 0.3 }), 0, 0.05, 0, 6));   // prop nut
    // three phase wires down to the arm
    [-0.004, 0, 0.004].forEach((z, i) => g.add(rod(V(-0.02, 0.006, z), V(-0.06, -0.004, z), 0.0013, [blk, red, M(0x3a64c8)][i])));
    return g;
  };
  B.prop = (dirSpin) => {
    // planform: tapered blade, rounded tip; twisted from ~24° at root to ~7° at tip
    const R = SAX.FRAME.propIn * 0.0254 / 2, g = new T.Group();
    const mk = () => {
      const s = new T.Shape(); const c0 = 0.022, c1 = 0.012;
      s.moveTo(0.012, -c0 * 0.35); s.bezierCurveTo(R * 0.35, -c0 * 0.55, R * 0.8, -c1 * 0.45, R, -0.002); s.quadraticCurveTo(R + 0.004, 0.002, R - 0.004, c1 * 0.35); s.bezierCurveTo(R * 0.7, c1 * 0.5, R * 0.35, c0 * 0.55, 0.012, c0 * 0.4); s.lineTo(0.012, -c0 * 0.35);
      const geo = new T.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: false, curveSegments: 12 });
      geo.rotateX(-Math.PI / 2); geo.translate(0, -0.0011, 0);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.max(0, x) / R, a = (24 - 17 * r) * Math.PI / 180 * dirSpin; const c = Math.cos(a), sn = Math.sin(a); p.setY(i, y * c - z * sn); p.setZ(i, y * sn + z * c); }
      geo.computeVertexNormals(); return geo;
    };
    const bladeM = M(0xffffff, { map: cfTex, roughness: 0.28, metalness: 0.3, side: T.DoubleSide });
    const geo = mk(); const b1 = new T.Mesh(geo, bladeM), b2 = new T.Mesh(geo, bladeM); b2.rotation.y = Math.PI; g.add(b1, b2);
    const tipM = M(dirSpin > 0 ? 0xff7a1a : 0xe9eef0); [0, Math.PI].forEach(a => { const t = box(0.012, 0.0024, 0.012, tipM, Math.cos(a) * (R - 0.01), 0, -Math.sin(a) * (R - 0.01)); g.add(t); });   // CW/CCW tip marks
    g.add(cylY(0.012, 0.008, blackGloss, 0, 0, 0, 20));
    return g;
  };
  B.esc = () => {
    const g = new T.Group(), shrink = M(0x6a3aa8, { roughness: 0.6 });
    const lab = tex(256, 64, (c, w, h) => { c.fillStyle = '#6a3aa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = font(26); c.fillText('30A BLHeli_32', 12, 30); c.font = font(18, 500); c.fillText('DSHOT300 · 6S', 12, 54); });
    g.add(labelBox(0.06, 0.010, 0.026, shrink, M(0xffffff, { map: lab, roughness: 0.6 }), 0, 0, 0, [3]));
    [-0.007, 0, 0.007].forEach((z, i) => g.add(rod(V(0.03, 0, z), V(0.05, 0.004, z), 0.0011, [blk, red, M(0x3a64c8)][i])));
    g.add(rod(V(-0.03, 0, -0.005), V(-0.05, 0.002, -0.005), 0.0016, red), rod(V(-0.03, 0, 0.005), V(-0.05, 0.002, 0.005), 0.0016, blk));
    return g;
  };
  B.podTex = tex(512, 256, (c, w, h) => { c.fillStyle = '#2f353a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2); c.fillStyle = '#ff7a1a'; c.fillRect(0, h - 22, w, 8); c.fillStyle = '#e8ecee'; c.font = font(64); c.fillText('SAADAXA', 30, 112); c.font = font(26, 500); c.fillStyle = '#9aa6ad'; c.fillText('DISASTER RESPONSE · PAYLOAD POD', 32, 154); c.fillStyle = '#1a1e21'; for (let i = 0; i < 9; i++) c.fillRect(330 + i * 18, 40, 8, 70); });

  /* ================= avionics ================= */
  B.fc = () => {
    const g = new T.Group(), body = M(0xd6d9dc, { roughness: 0.55 });
    const top = tex(512, 320, (c, w, h) => { c.fillStyle = '#2b2f33'; c.fillRect(0, 0, w, h); c.strokeStyle = '#555'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#fff'; c.font = font(64); c.fillText('PIXHAWK', 40, 120); c.font = font(40, 500); c.fillText('2.4.8 · FMU', 44, 175); c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(430, 100); c.lineTo(470, 160); c.lineTo(445, 160); c.lineTo(445, 230); c.lineTo(415, 230); c.lineTo(415, 160); c.lineTo(390, 160); c.fill(); c.fillStyle = '#9aa6ad'; c.font = font(26, 500); c.fillText('ArduCopter 4.x · EKF3', 44, 260); });
    const side = tex(512, 96, (c, w, h) => { c.fillStyle = '#d6d9dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; for (let i = 0; i < 9; i++) c.fillRect(20 + i * 54, 34, 40, 26); c.fillStyle = '#555'; c.font = font(14, 500); ['TELEM1', 'TELEM2', 'GPS', 'I2C', 'CAN', 'SPI', 'POWER', 'BUZZ', 'SW'].forEach((t, i) => c.fillText(t, 20 + i * 54, 82)); });
    const sm = M(0xffffff, { map: side }), tm = M(0xffffff, { map: top, roughness: 0.4 });
    const m = new T.Mesh(new T.BoxGeometry(0.082, 0.016, 0.050), [sm, sm, tm, body, sm, sm]); g.add(m);
    return g;
  };
  B.gnss = () => {
    const g = new T.Group(), sh = M(0xf1f2f0, { roughness: 0.4 });
    const top = tex(256, 256, (c, w, h) => { c.fillStyle = '#f1f2f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = font(42); c.textAlign = 'center'; c.fillText('RTK GNSS', 128, 92); c.font = font(26, 500); c.fillText('u-blox ZED-F9P', 128, 130); c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(128, 150); c.lineTo(160, 200); c.lineTo(96, 200); c.fill(); });
    const puck = new T.Mesh(new T.CylinderGeometry(0.038, 0.041, 0.014, 40), [sh, M(0xffffff, { map: top, roughness: 0.4 }), sh]); g.add(puck);
    const dome = new T.Mesh(new T.SphereGeometry(0.036, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf6f7f5, { roughness: 0.3, transparent: true, opacity: 0.55 })); dome.scale.y = 0.25; dome.position.y = 0.007; g.add(dome);
    g.add(rod(V(0, -0.115, 0), V(0, -0.007, 0), 0.005, cf), box(0.02, 0.012, 0.02, alu, 0, -0.112, 0));   // carbon mast + fold base
    return g;
  };
  B.rx = () => { const g = new T.Group(); g.add(box(0.02, 0.004, 0.014, M(0x111111), 0, 0, 0)); [[1, 1], [-1, 1]].forEach(([s]) => { g.add(rod(V(0.008, 0.002, 0.004 * s), V(0.045, 0.01, 0.03 * s), 0.0006, blk)); g.add(rod(V(0.035, 0.008, 0.024 * s), V(0.045, 0.01, 0.03 * s), 0.0009, white)); }); return g; };
  B.pm = () => { const g = new T.Group(); g.add(box(0.04, 0.003, 0.025, M(0xb83030), 0, 0, 0)); g.add(box(0.016, 0.008, 0.008, yellow, -0.022, 0.004, 0), box(0.016, 0.008, 0.008, yellow, 0.022, 0.004, 0)); g.add(box(0.008, 0.004, 0.006, white, 0, 0.004, 0.009)); return g; };

  /* ================= pod upper deck ================= */
  B.pdb = () => {
    const g = new T.Group();
    const top = tex(256, 256, (c, w, h) => { c.fillStyle = '#121416'; c.fillRect(0, 0, w, h); c.fillStyle = '#c99a3c'; [[20, 20], [200, 20], [20, 200], [200, 200], [110, 10], [110, 210]].forEach(([x, y]) => { c.fillRect(x, y, 36, 36); }); c.fillStyle = '#ddd'; c.font = font(20); c.fillText('PDB 6S · 120 A', 60, 130); c.font = font(14, 500); c.fillText('ESC1    ESC2    ESC3', 50, 160); });
    g.add(labelBox(0.11, 0.002, 0.11, M(0x121416), M(0xffffff, { map: top }), 0, 0, 0));
    const xt = box(0.022, 0.012, 0.016, yellow, -0.04, 0.007, 0); g.add(xt); g.add(box(0.004, 0.006, 0.004, blk, -0.051, 0.007, -0.004), box(0.004, 0.006, 0.004, blk, -0.051, 0.007, 0.004));
    [[0.03, 0.03], [0.03, -0.03]].forEach(([x, z]) => { g.add(cylY(0.005, 0.018, M(0x101820), x, 0.01, z, 16)); g.add(cylY(0.0048, 0.001, steel, x, 0.0195, z, 16)); });
    const bec = tex(256, 96, (c, w, h) => { c.fillStyle = '#2860b8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = font(32); c.fillText('UBEC 5V 5A', 16, 44); c.font = font(20, 500); c.fillText('2–6S input', 16, 78); });
    g.add(labelBox(0.03, 0.009, 0.02, M(0x2860b8), M(0xffffff, { map: bec }), 0.0, 0.0055, 0.035));
    g.add(rod(V(-0.04, 0.005, -0.006), V(-0.04, -0.05, 0.03), 0.003, red), rod(V(-0.04, 0.005, 0.006), V(-0.04, -0.05, -0.03), 0.003, blk));   // 10 AWG down to batteries
    return g;
  };
  B.pi = () => {
    const g = new T.Group();
    const pcbT = tex(512, 340, (c, w, h) => { c.fillStyle = '#1d6b34'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,220,140,.35)'; c.lineWidth = 2; for (let i = 0; i < 40; i++) { c.beginPath(); const y = 20 + Math.random() * 300; c.moveTo(Math.random() * 200, y); c.lineTo(200 + Math.random() * 300, y + (Math.random() - 0.5) * 40); c.stroke(); } c.fillStyle = '#d4a640'; [[14, 14], [478, 14], [14, 306], [478, 306]].forEach(([x, y]) => { c.beginPath(); c.arc(x + 10, y + 10, 12, 0, 7); c.fill(); }); c.fillStyle = '#fff'; c.font = font(26); c.fillText('Raspberry Pi 5', 30, 300); c.font = font(16, 500); c.fillText('© 2023 · 8GB', 260, 300); });
    g.add(labelBox(0.085, 0.0016, 0.056, M(0x1d6b34), M(0xffffff, { map: pcbT, roughness: 0.6 }), 0, -0.006, 0));
    g.add(box(0.015, 0.0014, 0.015, M(0x9aa3aa, { metalness: 0.8, roughness: 0.3 }), -0.012, -0.0045, -0.004));      // BCM2712
    g.add(box(0.012, 0.0012, 0.010, M(0x16181a), 0.008, -0.0048, -0.006));                                            // LPDDR4X
    // active cooler: finned heatsink + fan
    const fins = new T.Group(); fins.add(box(0.034, 0.002, 0.03, alu, -0.008, -0.003, -0.004)); for (let i = 0; i < 9; i++) fins.add(box(0.0009, 0.006, 0.028, alu, -0.024 + i * 0.0038, 0.001, -0.004)); g.add(fins);
    const fanT = tex(128, 128, (c) => { c.fillStyle = '#111'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#2a2d30'; for (let i = 0; i < 7; i++) { c.save(); c.translate(64, 64); c.rotate(i * 0.9); c.beginPath(); c.ellipse(26, 0, 26, 9, 0.5, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#ccc'; c.font = font(14); c.textAlign = 'center'; c.fillText('Pi', 64, 69); });
    const fan = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.005, 28), [black, M(0xffffff, { map: fanT }), black]); fan.position.set(0.012, 0.0035, -0.004); g.add(fan);
    // ports at +x edge: 2× USB stacks (blue inserts = USB3) + Ethernet
    [[-0.016, true], [0.0, false]].forEach(([z, u3]) => { g.add(box(0.017, 0.015, 0.013, steel, 0.036, 0.0015, z)); g.add(box(0.0005, 0.003, 0.009, M(u3 ? 0x2a6be0 : 0x111111), 0.0447, 0.005, z), box(0.0005, 0.003, 0.009, M(u3 ? 0x2a6be0 : 0x111111), 0.0447, -0.002, z)); });
    g.add(box(0.021, 0.013, 0.016, steel, 0.034, 0.0005, 0.019));
    // 40-pin GPIO header along the -z edge
    g.add(box(0.051, 0.0025, 0.005, black, -0.006, -0.004, -0.024));
    const pinM = gold; for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) g.add(box(0.0007, 0.006, 0.0007, pinM, -0.03 + i * 0.00254, -0.002, -0.0253 + j * 0.00254));
    // USB-C power + 2× micro-HDMI on the +z edge
    g.add(box(0.009, 0.0032, 0.007, steel, -0.03, -0.0035, 0.026), box(0.0065, 0.003, 0.006, steel, -0.016, -0.0035, 0.026), box(0.0065, 0.003, 0.006, steel, -0.004, -0.0035, 0.026));
    return g;
  };
  B.nvme = () => {
    const g = new T.Group();
    g.add(box(0.085, 0.0016, 0.056, M(0x121416), 0, 0, 0));
    const ssdT = tex(256, 128, (c, w, h) => { c.fillStyle = '#1a5a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#0e0f10'; c.fillRect(20, 20, 90, 88); c.fillRect(130, 20, 70, 88); c.fillStyle = '#fff'; c.fillRect(20, 20, 180, 30); c.fillStyle = '#111'; c.font = font(20); c.fillText('NVMe M.2 2242 · 256 GB', 26, 42); c.fillStyle = '#d4a640'; for (let i = 0; i < 12; i++) c.fillRect(220, 14 + i * 9, 30, 5); });
    g.add(labelBox(0.042, 0.002, 0.022, M(0x1a5a2c), M(0xffffff, { map: ssdT }), 0.0, 0.0018, 0.008));
    g.add(box(0.016, 0.0006, 0.012, M(0xd88a2a), 0.044, 0.004, -0.01));   // PCIe FFC ribbon
    return g;
  };
  B.lora = () => {
    const g = new T.Group();
    const t = tex(256, 160, (c, w, h) => { c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9ccd0'; c.fillRect(70, 20, 150, 110); c.fillStyle = '#333'; c.font = font(22); c.fillText('REYAX', 92, 58); c.font = font(26); c.fillText('RYLR998', 86, 92); c.font = font(16, 500); c.fillText('865 MHz · SX1276', 84, 118); });
    g.add(labelBox(0.03, 0.0016, 0.02, M(0x1f4fa8), M(0xffffff, { map: t }), 0, 0, 0));
    g.add(box(0.016, 0.0025, 0.014, steel, 0.003, 0.002, 0));
    const sma = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.01, 16), gold); sma.rotation.z = Math.PI / 2; sma.position.set(-0.019, 0.002, 0); g.add(sma);
    g.add(tube([[-0.024, 0.002, 0], [-0.045, 0.0, -0.01], [-0.06, -0.02, -0.03]], 0.0013, M(0x2a2a2a)));   // RG178 pigtail toward the Vivaldi feed
    for (let i = 0; i < 6; i++) g.add(box(0.0007, 0.005, 0.0007, gold, 0.012, -0.003, -0.006 + i * 0.00254));
    return g;
  };
  B.wifi = () => {
    const g = new T.Group();
    const t = tex(256, 96, (c, w, h) => { c.fillStyle = '#18191b'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa6ad'; c.font = font(24); c.fillText('AC1200 · 2.4/5.8 GHz', 14, 56); });
    g.add(labelBox(0.05, 0.015, 0.02, M(0x18191b), M(0xffffff, { map: t }), 0, 0, 0));
    g.add(box(0.012, 0.005, 0.009, steel, 0.031, 0, 0));          // USB plug
    // coax runs to two bulkhead SMA jacks on the pod floor; rubber-duck dipoles hang vertically (vertical polarisation, omni in azimuth)
    const duck = M(0x15171a, { roughness: 0.55 });
    [[-0.005, -0.025], [-0.005, 0.095]].forEach(([x, z]) => {
      g.add(tube([[0.0, -0.007, z > 0 ? 0.01 : -0.01], [x, -0.06, z * 0.8], [x, -0.128, z]], 0.0012, M(0x2a2a2a)));
      g.add(cylY(0.004, 0.006, gold, x, -0.131, z, 14));                 // SMA bulkhead on pod floor
      g.add(cylY(0.0055, 0.01, duck, x, -0.139, z, 16));                 // hinge knuckle
      const ant = new T.Mesh(new T.CylinderGeometry(0.0042, 0.0055, 0.095, 16), duck); ant.position.set(x, -0.192, z); g.add(ant);
      const tip = new T.Mesh(new T.SphereGeometry(0.0042, 12, 8), duck); tip.position.set(x, -0.2395, z); g.add(tip);
    });
    return g;
  };
  B.amp = () => { const g = new T.Group(); g.add(box(0.04, 0.0016, 0.03, M(0x1a1a8a), 0, 0, 0)); g.add(box(0.008, 0.0012, 0.008, black, -0.006, 0.0014, 0)); g.add(cylY(0.004, 0.008, M(0x203040), 0.012, 0.004, 0.008, 12)); const mic = new T.Mesh(new T.SphereGeometry(0.006, 16, 12), M(0x101010, { roughness: 1 })); mic.position.set(0.012, -0.012, -0.01); g.add(mic, rod(V(0.012, -0.001, -0.01), V(0.012, -0.007, -0.01), 0.0012, blk)); return g; };

  /* ================= batteries ================= */
  // Soft LiPo pack: rounded-rectangle section extruded along x with bevelled ends, glossy shrink-wrap,
  // printed Tattu labels on top and both sides, Velcro strap, 10 AWG silicone leads + XT90, 7-wire JST-XH balance lead.
  B.batt = () => {
    const g = new T.Group(), L = 0.165, H = 0.059, W = 0.064, r = 0.009, bv = 0.004;
    const sh = new T.Shape(), hw = W / 2 - bv, hh = H / 2 - bv, rr = r - bv;
    sh.moveTo(-hw + rr, -hh); sh.lineTo(hw - rr, -hh); sh.quadraticCurveTo(hw, -hh, hw, -hh + rr); sh.lineTo(hw, hh - rr); sh.quadraticCurveTo(hw, hh, hw - rr, hh);
    sh.lineTo(-hw + rr, hh); sh.quadraticCurveTo(-hw, hh, -hw, hh - rr); sh.lineTo(-hw, -hh + rr); sh.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const geo = new T.ExtrudeGeometry(sh, { depth: L - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 6 });
    geo.translate(0, 0, -(L - 2 * bv) / 2); geo.rotateY(Math.PI / 2);                     // length along x, width along z
    const wrap = M(0x1b2027, { roughness: 0.22, metalness: 0.15 });
    g.add(new T.Mesh(geo, wrap));
    const art = (w2, h2, side) => tex(w2, h2, (c, w, h) => {
      c.fillStyle = '#1b2027'; c.fillRect(0, 0, w, h);
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#f2b600'); gr.addColorStop(1, '#ff7a1a'); c.fillStyle = gr; c.fillRect(0, h * 0.78, w, h * 0.08);
      c.fillStyle = '#fff'; c.font = font(h * 0.3); c.fillText('TATTU', w * 0.05, h * 0.36);
      c.fillStyle = '#f2b600'; c.font = font(h * 0.14); c.fillText('G-TECH  25C', w * 0.05 + h * 1.12, h * 0.34);
      c.fillStyle = '#e8ecee'; c.font = font(h * 0.15, 600); c.fillText('10000mAh  22.2V  6S1P', w * 0.05, h * 0.62);
      if (side) { c.fillStyle = '#9aa6ad'; c.font = font(h * 0.09, 500); c.fillText('Li-Po · 222 Wh · do not puncture · charge ≤ 1C', w * 0.05, h * 0.74); }
    });
    const lab = (w2, h2, tx, pos, rot) => { const m = new T.Mesh(new T.PlaneGeometry(w2, h2), M(0xffffff, { map: tx, roughness: 0.25, transparent: false })); m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]); g.add(m); };
    lab(0.13, 0.05, art(780, 300, false), [-0.006, H / 2 + 0.0004, 0], [-Math.PI / 2, 0, 0]);
    const sideT = art(780, 270, true);
    lab(0.13, 0.045, sideT, [-0.006, 0, W / 2 + 0.0004], [0, 0, 0]);
    lab(0.13, 0.045, sideT, [-0.006, 0, -W / 2 - 0.0004], [0, Math.PI, 0]);
    // Velcro strap around the pack
    const strapM = M(0x0e0f10, { roughness: 0.95 });
    g.add(box(0.022, 0.003, W + 0.004, strapM, -0.045, H / 2 + 0.0015, 0), box(0.022, 0.003, W + 0.004, strapM, -0.045, -H / 2 - 0.0015, 0), box(0.022, H + 0.006, 0.003, strapM, -0.045, 0, W / 2 + 0.0015), box(0.022, H + 0.006, 0.003, strapM, -0.045, 0, -W / 2 - 0.0015));
    // lead exit at the +x end: epoxy potting + heat-shrink, then flexible silicone leads to the XT90
    g.add(box(0.006, 0.016, 0.03, M(0x2a2a2a, { roughness: 0.6 }), L / 2 + 0.001, 0.012, -0.006));
    g.add(tube([[L / 2, 0.016, -0.012], [L / 2 + 0.016, 0.02, -0.016], [L / 2 + 0.024, 0.04, -0.01], [L / 2 + 0.026, 0.06, -0.004]], 0.0032, M(0xc0281f, { roughness: 0.35 })));
    g.add(tube([[L / 2, 0.016, 0.0], [L / 2 + 0.016, 0.022, 0.004], [L / 2 + 0.024, 0.042, 0.006], [L / 2 + 0.026, 0.06, 0.006]], 0.0032, M(0x151515, { roughness: 0.35 })));
    const xt = new T.Group(); xt.add(box(0.021, 0.024, 0.012, yellow, 0, 0, 0)); xt.add(cylY(0.0028, 0.002, M(0x111111), 0, 0.0125, -0.003, 12), cylY(0.0028, 0.002, M(0x111111), 0, 0.0125, 0.003, 12)); xt.position.set(L / 2 + 0.026, 0.073, 0.001); g.add(xt);
    // 6S balance lead: 7 thin wires into a white JST-XH plug
    for (let i = 0; i < 7; i++) { const z = 0.012 + i * 0.0018; g.add(tube([[L / 2, 0.004, z], [L / 2 + 0.018, 0.006, z + 0.002], [L / 2 + 0.03, 0.02, z + 0.004]], 0.0006, i ? red : blk)); }
    g.add(box(0.008, 0.007, 0.018, white, L / 2 + 0.032, 0.022, 0.0215));
    return g;
  };

  /* ================= under-pod sensors ================= */
  B.d435 = () => {
    const g = new T.Group(), inner = new T.Group();
    const face = tex(720, 200, (c, w, h) => { c.fillStyle = '#060708'; c.fillRect(0, 0, w, h); const ring = (x, r, col) => { c.fillStyle = '#16181b'; c.beginPath(); c.arc(x, 100, r + 10, 0, 7); c.fill(); const gr = c.createRadialGradient(x - r / 3, 90, 2, x, 100, r); gr.addColorStop(0, col); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.beginPath(); c.arc(x, 100, r, 0, 7); c.fill(); }; ring(90, 34, '#3a3550'); ring(300, 30, '#521818'); ring(470, 34, '#3a3550'); ring(620, 26, '#20304a'); c.fillStyle = '#b8c0c8'; c.font = font(20, 500); c.fillText('intel  REALSENSE', 250, 182); });
    const body = M(0xb8bec4, { metalness: 0.75, roughness: 0.35 });
    const fm = M(0xffffff, { map: face, roughness: 0.15, metalness: 0.2 });
    inner.add(new T.Mesh(new T.BoxGeometry(0.025, 0.025, 0.09), [fm, body, body, body, body, body]));
    [-0.045, 0.045].forEach(z => { const e = new T.Mesh(new T.CylinderGeometry(0.0125, 0.0125, 0.025, 20, 1, false, 0, Math.PI), body); e.rotation.z = Math.PI / 2; e.rotation.y = z > 0 ? 0 : Math.PI; e.position.z = z; inner.add(e); });
    inner.add(box(0.006, 0.004, 0.01, steel, -0.012, 0, 0.03));  // USB-C
    g.add(inner); inner.rotation.z = -Math.PI / 6;
    g.add(box(0.02, 0.006, 0.02, black, -0.004, 0.015, 0));       // tilt bracket
    return g;
  };
  B.lwir = () => {
    const g = new T.Group(), body = M(0x3a3f44, { metalness: 0.7, roughness: 0.35 });
    const t = tex(256, 256, (c, w, h) => { c.fillStyle = '#3a3f44'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8ecee'; c.font = font(30); c.fillText('Waveshare', 30, 90); c.font = font(24, 500); c.fillText('Thermal-45 (C)', 30, 130); c.fillStyle = '#ff7a1a'; c.fillText('LWIR 8–14 µm', 30, 172); });
    g.add(new T.Mesh(new T.BoxGeometry(0.026, 0.022, 0.026), [body, body, M(0xffffff, { map: t }), body, body, body]));
    g.add(cylY(0.0095, 0.008, black, 0, -0.015, 0, 28));
    const ge = new T.Mesh(new T.SphereGeometry(0.0078, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0x2b2540, { metalness: 1, roughness: 0.12 })); ge.scale.y = 0.35; ge.position.y = -0.019; g.add(ge);   // germanium lens
    g.add(box(0.009, 0.0035, 0.002, steel, 0, 0.002, 0.0135));
    return g;
  };
  B.flow = () => { const g = new T.Group(); g.add(box(0.03, 0.012, 0.03, M(0x1a1c1e), 0, 0, 0)); g.add(cylY(0.0045, 0.004, blackGloss, -0.006, -0.008, 0, 16)); g.add(box(0.006, 0.002, 0.004, M(0x5a2020, { roughness: 0.1 }), 0.007, -0.0065, 0)); g.add(box(0.008, 0.003, 0.004, white, 0, 0.007, 0.012)); return g; };
  B.luna = () => { const g = new T.Group(); g.add(box(0.035, 0.012, 0.021, M(0x16181b), 0, 0, 0)); [-0.008, 0.008].forEach(x => { g.add(cylY(0.0055, 0.003, M(0x2b2f6a, { metalness: 0.5, roughness: 0.2 }), x, -0.0072, 0, 20)); }); return g; };
  B.servo = () => {
    const g = new T.Group();
    const t = tex(320, 128, (c, w, h) => { c.fillStyle = '#121314'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8ecee'; c.font = font(34); c.fillText('MG996R', 20, 56); c.font = font(20, 500); c.fillStyle = '#9aa6ad'; c.fillText('Metal gear · 11 kg·cm', 20, 96); });
    const bm = M(0x121314); g.add(new T.Mesh(new T.BoxGeometry(0.040, 0.020, 0.020), [bm, bm, bm, bm, M(0xffffff, { map: t }), M(0xffffff, { map: t })]));
    g.add(box(0.054, 0.0025, 0.020, bm, 0, 0.004, 0));                     // mounting tabs
    g.add(cylY(0.006, 0.004, white, 0.01, -0.012, 0, 20)); g.add(box(0.03, 0.002, 0.005, white, 0.01, -0.0145, 0));   // output horn
    return g;
  };
  B.hook = () => { const g = new T.Group(); const h = new T.Mesh(new T.TorusGeometry(0.013, 0.0028, 10, 28, Math.PI * 1.55), steel); h.rotation.set(0, Math.PI / 2, Math.PI * 0.72); g.add(h); g.add(rod(V(0, 0.032, 0), V(0, 0.012, 0), 0.0025, steel)); g.add(rod(V(0, 0.012, 0.0), V(0, -0.006, 0.012), 0.0013, M(0xc0c4c8, { metalness: 0.9 }))); g.add(box(0.012, 0.01, 0.012, alu, 0, 0.035, 0)); return g; };
  B.spk = () => { const g = new T.Group(); const gr = tex(128, 128, (c) => { c.fillStyle = '#0d0d0e'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#333'; for (let y = 8; y < 128; y += 10) for (let x = 8; x < 128; x += 10) if ((x - 64) ** 2 + (y - 64) ** 2 < 56 * 56) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } }); const k = M(0x151515); g.add(new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.012, 32), [k, k, M(0xffffff, { map: gr })])); return g; };
  B.aid = () => { const g = new T.Group(); const t = tex(256, 180, (c, w, h) => { c.fillStyle = '#c8322a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(104, 30, 48, 120); c.fillRect(68, 66, 120, 48); c.font = font(22); c.fillText('FIRST AID', 72, 172); }); const r = M(0xc8322a, { roughness: 0.8 }), tm = M(0xffffff, { map: t, roughness: 0.8 }); g.add(new T.Mesh(new T.BoxGeometry(0.1, 0.05, 0.07), [r, r, tm, r, tm, tm])); g.add(new T.Mesh(new T.TorusGeometry(0.009, 0.002, 8, 20), blk).translateY(0.033)); return g; };

  /* ================= Vivaldi tapered-slot antenna (865 MHz) ================= */
  // FR-4 board 200×180 mm, copper on both faces with an exponentially tapered slot + circular cavity.
  // Mounted vertically on the pod's rear wall by two carbon struts, slot opening to the rear (end-fire toward the launch point),
  // tilted 15° down. Vertical board → vertical polarisation, matching the ground node's whip.
  B.vivaldi = () => {
    const V0 = SAX.VIV, sb = SAX.SUBSTRATES[V0.sub], w = V0.L, hh = V0.H, part = SAX.PARTS.find(q => q.id === 'vivaldi');
    const g = new T.Group(), ant = new T.Group();
    const sub = new T.Mesh(new T.BoxGeometry(w, hh, sb.t / 1000), M(sb.col, { roughness: 0.55, metalness: 0.05 })); ant.add(sub);
    // copper outline: a "C" that wraps around the slot, so the slot opens cleanly at the rear edge
    const e = Math.min(0.004, hh * 0.03), N = 30, x0 = w * 0.18, x1 = -w / 2 + e, a0 = 0.0006, a1 = hh * 0.40, k = Math.log(a1 / a0) / (x0 - x1);
    const A = x => a0 * Math.exp(k * (x0 - x));
    const cu = new T.Shape(); cu.moveTo(x1, A(x1)); cu.lineTo(x1, hh / 2 - e); cu.lineTo(w / 2 - e, hh / 2 - e); cu.lineTo(w / 2 - e, -hh / 2 + e); cu.lineTo(x1, -hh / 2 + e); cu.lineTo(x1, -A(x1));
    for (let i = 1; i <= N; i++) { const x = x1 + (x0 - x1) * i / N; cu.lineTo(x, -A(x)); }
    for (let i = N; i >= 0; i--) { const x = x1 + (x0 - x1) * i / N; cu.lineTo(x, A(x)); }
    const cr = Math.min(0.012, w * 0.07, hh * 0.1), cav = new T.Path(); cav.absarc(Math.min(x0 + cr * 1.4, w / 2 - e - cr - 0.002), 0, cr, 0, Math.PI * 2, true); cu.holes.push(cav);
    const cuM = M(0xe0a85a, { metalness: 0.7, roughness: 0.28, side: T.DoubleSide, emissive: 0x2a1a08 });
    const zt = sb.t / 2000 + 0.0001;
    const f1 = new T.Mesh(new T.ShapeGeometry(cu, 16), cuM); f1.position.z = zt; ant.add(f1);
    const f2 = new T.Mesh(new T.ShapeGeometry(cu, 16), cuM); f2.position.z = -zt; ant.add(f2);
    const sma = new T.Mesh(new T.CylinderGeometry(0.0032, 0.0032, 0.014, 16), gold); sma.rotation.z = Math.PI / 2; sma.position.set(w / 2 + 0.006, 0, 0); ant.add(sma);
    ant.add(box(0.008, 0.009, 0.009, gold, w / 2 + 0.001, 0, 0));
    ant.rotation.z = 15 * Math.PI / 180;
    g.add(ant);
    // struts to the pod rear wall (world x = -0.13)
    const wallX = -0.13 - part.pos[0], c0 = Math.cos(ant.rotation.z), sn = Math.sin(ant.rotation.z), P2 = (x, y) => V(x * c0 - y * sn, x * sn + y * c0, 0);
    [hh * 0.3, -hh * 0.3].forEach(y => { const a = P2(w / 2 - 0.004, y); g.add(rod(a, V(wallX + 0.001, a.y, 0), 0.0035, cf)); g.add(box(0.012, 0.014, 0.012, alu, wallX - 0.005, a.y, 0)); g.add(box(0.01, 0.012, 0.006, alu, a.x - 0.002, a.y, 0)); });
    const fp = P2(w / 2 + 0.013, 0); g.add(tube([[wallX + 0.001, fp.y + 0.05, 0.0], [wallX + 0.01, fp.y + 0.02, 0.0], [fp.x + 0.006, fp.y + 0.008, 0], [fp.x, fp.y, 0]], 0.0016, M(0x2a2a2a)));
    g.add(cylY(0.005, 0.008, M(0x111111), wallX - 0.001, fp.y + 0.05, 0, 12));
    return g;
  };

  /* ================= payload assembly imported from the STEP file ================= */
  // SAX.CAD holds tessellated parts in 0.1 mm, CAD axes (X right, Y forward, Z up).
  // Mapping to the twin (x forward, y up, z right): x = Y, y = Z − 586.5 mm (servo cover top sits on the pod floor), z = X.
  const cadMat = n => {
    n = n.toLowerCase();
    if (n.includes('container') || n.includes('lid')) return M(0xeceae4, { roughness: 0.45, metalness: 0.05 });
    if (n.includes('identification')) return M(0xd7312a, { roughness: 0.5 });
    if (n.includes('servo actuator') || n.includes('circuit cover')) return M(0x1a1c1f, { roughness: 0.5, metalness: 0.2 });
    if (n.includes('bush')) return M(0xc9a24a, { metalness: 0.85, roughness: 0.3 });
    if (n.includes('latch frame')) return M(0x9aa4ac, { metalness: 0.85, roughness: 0.3 });
    return M(0xc6cbd0, { metalness: 0.9, roughness: 0.25 });
  };
  const cadGroup = (pid, match) => {
    const part = SAX.PARTS.find(q => q.id === pid), g = new T.Group();
    if (!SAX.CAD) return g;
    SAX.CAD.parts.filter(cp => match.some(m => cp.n.toLowerCase().includes(m))).forEach(cp => {
      const n = cp.p.length / 3, arr = new Float32Array(cp.p.length);
      for (let i = 0; i < n; i++) { const X = cp.p[3 * i] / 10000, Y = cp.p[3 * i + 1] / 10000, Z = cp.p[3 * i + 2] / 10000; arr[3 * i] = Y - part.pos[0]; arr[3 * i + 1] = Z - 0.5865 - part.pos[1]; arr[3 * i + 2] = X - part.pos[2]; }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(arr, 3)); geo.setIndex(cp.i); geo.computeVertexNormals();
      const m = new T.Mesh(geo, cadMat(cp.n)); m.userData.cad = cp.n; g.add(m);
    });
    return g;
  };
  if (SAX.CAD) {
    B.servo = () => cadGroup('servo', ['servo actuator', 'servo circuit cover', 'servo output shaft']);
    B.hook = () => cadGroup('hook', ['latch frame', 'locking hook', 'latch pivot', 'mounting bush']);
    B.aid = () => {
      const g = cadGroup('aid', ['medical payload container', 'medical payload lid', 'identification panel', 'captive screw']);
      // white cross printed on the red ID panel (front face, CAD Y = 48.5 mm)
      const part = SAX.PARTS.find(q => q.id === 'aid'), cx = 0.0487 - part.pos[0], cy = (250 - 586.5) / 1000 - part.pos[1];
      const wm = M(0xffffff, { roughness: 0.5 }); g.add(box(0.0012, 0.022, 0.007, wm, cx, cy, 0), box(0.0012, 0.007, 0.022, wm, cx, cy, 0));
      return g;
    };
  }

  return B;
};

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
    // two dipoles out through the pod wall, angled down-outward
    [[-0.012], [0.012]].forEach(([x]) => { g.add(rod(V(x, 0.0, -0.01), V(x * 1.6, -0.02, -0.11), 0.0035, M(0x111214))); g.add(cylY(0.0045, 0.006, M(0x111214), x, 0, -0.013, 12)); });
    return g;
  };
  B.amp = () => { const g = new T.Group(); g.add(box(0.04, 0.0016, 0.03, M(0x1a1a8a), 0, 0, 0)); g.add(box(0.008, 0.0012, 0.008, black, -0.006, 0.0014, 0)); g.add(cylY(0.004, 0.008, M(0x203040), 0.012, 0.004, 0.008, 12)); const mic = new T.Mesh(new T.SphereGeometry(0.006, 16, 12), M(0x101010, { roughness: 1 })); mic.position.set(0.012, -0.012, -0.01); g.add(mic, rod(V(0.012, -0.001, -0.01), V(0.012, -0.007, -0.01), 0.0012, blk)); return g; };

  /* ================= batteries ================= */
  B.batt = () => {
    const g = new T.Group(), wrap = M(0x2a2e33, { roughness: 0.6 });
    const lab = tex(660, 260, (c, w, h) => { c.fillStyle = '#25292d'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9b23a'; c.fillRect(0, 0, 70, h); c.fillStyle = '#fff'; c.font = font(64); c.fillText('TATTU', 96, 86); c.fillStyle = '#d9b23a'; c.font = font(34); c.fillText('G-TECH', 330, 84); c.fillStyle = '#e8ecee'; c.font = font(40, 600); c.fillText('10000mAh  22.2V  25C  6S1P', 96, 160); c.fillStyle = '#9aa6ad'; c.font = font(26, 500); c.fillText('Li-Po · 222 Wh · 1400 g', 96, 214); });
    const lm = M(0xffffff, { map: lab, roughness: 0.55 });
    g.add(new T.Mesh(new T.BoxGeometry(0.165, 0.059, 0.064), [wrap, wrap, lm, wrap, lm, lm]));
    // main leads with XT90, and white JST-XH balance lead
    g.add(tube([[0.082, 0.02, -0.01], [0.1, 0.03, -0.012], [0.11, 0.05, -0.006]], 0.0032, red), tube([[0.082, 0.02, 0.004], [0.1, 0.03, 0.006], [0.11, 0.05, 0.004]], 0.0032, blk));
    g.add(box(0.02, 0.014, 0.022, yellow, 0.114, 0.058, -0.001));
    g.add(tube([[0.082, 0.025, 0.02], [0.095, 0.035, 0.024], [0.098, 0.045, 0.024]], 0.0015, white), box(0.008, 0.006, 0.02, white, 0.099, 0.049, 0.024));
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

  return B;
};

/* SAADAXA digital twin — 3D model (three.js r128).
   Units are metres, built from the same positions the CG maths uses (data.js). */
window.SAX = window.SAX || {};
SAX.Twin3D = function (host, onPick) {
  const T = THREE;
  const W0 = host.clientWidth, H0 = host.clientHeight;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(W0, H0);
  renderer.localClippingEnabled = true;
  renderer.outputEncoding = T.sRGBEncoding;
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, W0 / H0, 0.01, 20);
  camera.position.set(0.95, 0.42, 1.05);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, -0.1, 0); controls.enableDamping = true; controls.minDistance = 0.4; controls.maxDistance = 3.2;

  scene.add(new T.HemisphereLight(0xdfe8ee, 0x1a1d20, 0.9));
  const sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(1.5, 2.5, 1.2); scene.add(sun);
  const rim = new T.DirectionalLight(0x88b8ff, 0.35); rim.position.set(-2, 0.5, -1.5); scene.add(rim);
  const grid = new T.GridHelper(2.4, 24, 0x34404a, 0x232a30); grid.position.y = -0.383; scene.add(grid);

  const clip = new T.Plane(new T.Vector3(0, 0, -1), 0);
  const mats = [];
  const M = (col, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.55, metalness: 0.15 }, o)); m.userData.base = { opacity: 1, transparent: false }; mats.push(m); return m; };
  const cf = M(0x2a2e32, { roughness: 0.42, metalness: 0.35 }), cfL = M(0x3a4046, { roughness: 0.4, metalness: 0.4 });
  const alu = M(0x9aa3aa, { metalness: 0.8, roughness: 0.3 });
  [cf, cfL, alu].forEach(m => { m.userData.fade = true; });
  const shellM = M(0x30363b, { roughness: 0.6, side: T.DoubleSide }); shellM.userData.shell = true;
  const PB = SAX.Parts3D(T, M);
  const plateM = M(0xffffff, { map: PB.cfTex, roughness: 0.4, metalness: 0.3 }); plateM.userData.shell = true;
  const cfArm = PB.cf;
  const podTexM = M(0xffffff, { map: PB.podTex, roughness: 0.6, side: T.DoubleSide }); podTexM.userData.shell = true;

  const root = new T.Group(); scene.add(root);
  const groups = {};   // pid -> {grp, base:Vector3, ex:Vector3}
  const reg = (pid, grp, ex) => { grp.userData.pid = pid; grp.traverse(o => { o.userData.pid = pid; }); root.add(grp); groups[pid] = { grp, base: grp.position.clone(), ex: ex || new T.Vector3() }; return grp; };

  const cyl = (a, b, r, mat) => { const d = new T.Vector3().subVectors(b, a), L = d.length(); const m = new T.Mesh(new T.CylinderGeometry(r, r, L, 16), mat); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m; };
  const box = (s, mat, p) => { const m = new T.Mesh(new T.BoxGeometry(s[0], s[1], s[2]), mat); if (p) m.position.set(p[0], p[1], p[2]); return m; };
  const edges = (mesh, col = 0x55616a) => { const e = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 25), new T.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 })); mesh.add(e); return mesh; };

  const R = SAX.FRAME.armR, ang = i => (30 + 60 * i) * Math.PI / 180;   // Hexa-X: camera looks forward between arms

  /* ---- frame: plates, arms, fold joints, landing gear ---- */
  const frame = new T.Group();
  const hexPlate = (r, y) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 0.003, 6), plateM); m.position.y = y; m.rotation.y = Math.PI / 6; return edges(m); };
  frame.add(hexPlate(0.125, 0.018), hexPlate(0.135, -0.018));
  for (let i = 0; i < 6; i++) {
    const a = ang(i), d = new T.Vector3(Math.cos(a), 0, Math.sin(a));
    frame.add(cyl(d.clone().multiplyScalar(0.07), d.clone().multiplyScalar(R - 0.02), 0.008, cfArm));
    const j = box([0.036, 0.03, 0.03], cfL); j.position.copy(d.clone().multiplyScalar(0.165)); j.rotation.y = -a; frame.add(j);
    const s = cyl(new T.Vector3(Math.cos(a + 0.5) * 0.1, -0.018, Math.sin(a + 0.5) * 0.1), new T.Vector3(Math.cos(a + 0.5) * 0.1, 0.018, Math.sin(a + 0.5) * 0.1), 0.004, alu); frame.add(s);
  }
  // T-style landing gear: one leg per side, triangular junction, long foot tube. Leg drop is a live parameter.
  let gearG = null;
  function buildGear(drop) {
    if (gearG) frame.remove(gearG);
    gearG = new T.Group();
    const fy = -0.02 - drop, spread = 0.09 + drop * 0.32;
    [1, -1].forEach(sd => {
      gearG.add(cyl(new T.Vector3(0, -0.02, 0.09 * sd), new T.Vector3(0, fy, spread * sd), 0.0075, cfArm));
      gearG.add(cyl(new T.Vector3(-0.2, fy - 0.015, spread * sd), new T.Vector3(0.2, fy - 0.015, spread * sd), 0.009, cfL));
      const tri = box([0.07, 0.03, 0.02], cfL); tri.position.set(0, fy, spread * sd); gearG.add(tri);
    });
    gearG.traverse(o => { o.userData.pid = 'frame'; });
    frame.add(gearG);
    grid.position.y = fy - 0.024;
  }
  buildGear(SAX.FRAME.gear);
  reg('frame', frame);

  /* ---- motors, props, ESCs ---- */
  const motors = new T.Group(), props = new T.Group(), escs = new T.Group();
  const propSpin = [];
  for (let i = 0; i < 6; i++) {
    const a = ang(i), x = Math.cos(a) * R, z = Math.sin(a) * R;
    const mt = PB.motor(); mt.rotation.y = -a;
    mt.position.set(x, 0, z); mt.userData.dir = new T.Vector3(Math.cos(a), 0, Math.sin(a)); motors.add(mt);
    const dirSpin = i % 2 ? 1 : -1;
    const pr = PB.prop(dirSpin); pr.position.set(x, 0.06, z);
    pr.userData.dirSpin = dirSpin; propSpin.push(pr); props.add(pr);
    const e = PB.esc(); e.position.set(Math.cos(a) * 0.235, -0.016, Math.sin(a) * 0.235); e.rotation.y = -a; e.userData.dir = new T.Vector3(Math.cos(a), 0, Math.sin(a)); escs.add(e);
  }
  reg('motor', motors); reg('prop', props, new T.Vector3(0, 0.16, 0)); reg('esc', escs);

  /* ---- covered payload pod: shell + divider deck ---- */
  const pod = new T.Group();
  const shell = edges(new T.Mesh(new T.BoxGeometry(0.26, 0.16, 0.15), [shellM, shellM, shellM, shellM, podTexM, podTexM]), 0x7c8a94); shell.position.y = -0.13; pod.add(shell);
  const divider = box([0.25, 0.004, 0.14], plateM, [0, -0.135, 0]); pod.add(divider);
  const shelf = box([0.24, 0.004, 0.13], M(0x3b434a), [0, -0.055, 0]); pod.add(shelf);
  const lip = edges(box([0.27, 0.01, 0.16], cfL, [0, -0.048, 0])); pod.add(lip);
  reg('pod', pod);
  reg('damp', (() => { const g = new T.Group(); const dm = M(0x8a3a3a, { roughness: 0.9 }); [[0.09, 0.05], [-0.09, 0.05], [0.09, -0.05], [-0.09, -0.05]].forEach(p => { const d = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.022, 12), dm); d.position.set(p[0], -0.035, p[1]); g.add(d); }); return g; })(), new T.Vector3(0, 0.06, 0));
  reg('wire', (() => { const g = new T.Group(); const wm = M(0xb0302a); const wb = M(0x111111); g.add(cyl(new T.Vector3(0.02, -0.12, 0.05), new T.Vector3(0.02, -0.02, 0.05), 0.004, wm)); g.add(cyl(new T.Vector3(0.03, -0.12, 0.055), new T.Vector3(0.03, -0.02, 0.055), 0.004, wb)); return g; })(), new T.Vector3(0, 0.05, 0.12));

  /* ---- all boxed parts from data.js ---- */
  const groupShift = { top: [0, 0.2, 0], deck: [0, 0.02, 0], batt: [0, -0.16, 0], under: [0, -0.34, 0], comms: [-0.26, 0, 0], load: [0, -0.52, 0] };
  const spread = { top: 1.4, deck: 2.4, batt: 3.2, under: 2.2, comms: 1, load: 1 };
  const darkM = M(0x0c0d0f, { roughness: 0.2, metalness: 0.6 });
  SAX.PARTS.forEach(p => {
    if (!p.size) return;
    const grp = new T.Group(), col = new T.Color(p.col || '#777');
    const mat = M(col, { roughness: p.g === 'batt' ? 0.7 : 0.45 });
    let mesh;
    const bk = (p.id === 'battA' || p.id === 'battB') ? 'batt' : p.id;
    if (typeof PB[bk] === 'function' && bk !== 'motor' && bk !== 'prop' && bk !== 'esc') {
      mesh = PB[bk]();
    } else if (p.shape === 'puck') {
      mesh = new T.Mesh(new T.CylinderGeometry(0.04, 0.042, 0.018, 28), mat);
      grp.add(cyl(new T.Vector3(0, -0.115, 0), new T.Vector3(0, -0.005, 0), 0.004, alu));
    } else if (p.shape === 'd435') {
      mesh = box(p.size, mat); [-0.025, 0, 0.025, 0.04].forEach((zz, k) => { const l = new T.Mesh(new T.CylinderGeometry(k === 3 ? 0.004 : 0.006, k === 3 ? 0.004 : 0.006, 0.004, 16), darkM); l.rotation.z = Math.PI / 2; l.position.set(0.013, 0, zz - 0.007); mesh.add(l); });
      mesh.rotation.z = -Math.PI / 6;                                  // 30° down-tilt
    } else if (p.shape === 'lens') {
      mesh = box(p.size, mat); const l = new T.Mesh(new T.CylinderGeometry(0.008, 0.009, 0.012, 20), darkM); l.position.y = -0.017; mesh.add(l);
    } else if (p.shape === 'hook') {
      mesh = new T.Mesh(new T.TorusGeometry(0.014, 0.003, 10, 24, Math.PI * 1.6), alu); mesh.rotation.y = Math.PI / 2;
      grp.add(cyl(new T.Vector3(0, 0.03, 0), new T.Vector3(0, 0.012, 0), 0.0025, alu));
    } else if (p.shape === 'disc') {
      mesh = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, p.size[1], 24), mat);
    } else if (p.shape === 'vivaldi') {
      // PCB with an exponentially tapered slot opening to the rear edge (end-fire toward -x)
      const w = p.size[0], hh = p.size[1], sh = new T.Shape();
      sh.moveTo(-w / 2, -hh / 2); sh.lineTo(w / 2, -hh / 2); sh.lineTo(w / 2, hh / 2); sh.lineTo(-w / 2, hh / 2); sh.lineTo(-w / 2, -hh / 2);
      const hole = new T.Path(); const N = 28, a0 = 0.0015, a1 = hh * 0.42, k = Math.log(a1 / a0) / (w * 0.8);
      const pts = []; for (let i = 0; i <= N; i++) { const x = w * 0.3 - (w * 0.8) * i / N; pts.push([x, a0 * Math.exp(k * (w * 0.3 - x))]); }
      hole.moveTo(pts[0][0], -pts[0][1]); pts.forEach(q => hole.lineTo(q[0], -q[1])); for (let i = N; i >= 0; i--) hole.lineTo(pts[i][0], pts[i][1]); hole.lineTo(pts[0][0], -pts[0][1]);
      sh.holes.push(hole);
      mesh = new T.Mesh(new T.ShapeGeometry(sh), M(0x2f6b3a, { side: T.DoubleSide, roughness: 0.6, metalness: 0.2 }));
      const cu = new T.Mesh(new T.ShapeGeometry(sh), M(0xc98a3a, { side: T.DoubleSide, metalness: 0.7, roughness: 0.35 })); cu.position.z = 0.0012; mesh.add(cu);
      grp.add(cyl(new T.Vector3(0.1, 0.09, 0.002), new T.Vector3(0.13, 0.09, 0.002), 0.0035, alu));
      mesh.rotation.z = -0.25;
    } else {
      mesh = box(p.size, mat);
      if (p.id === 'aid') { const wm = M(0xffffff); mesh.add(box([0.06, 0.004, 0.014], wm, [0, 0.026, 0])); mesh.add(box([0.014, 0.004, 0.05], wm, [0, 0.026, 0])); grp.add(cyl(new T.Vector3(0, 0.025, 0), new T.Vector3(0, 0.05, 0), 0.0015, alu)); }
      if (p.g === 'batt') { mesh.add(box([0.12, 0.002, 0.066], M(0x1d1f22), [0, 0.03, 0])); }
      if (p.id === 'pi') { mesh.add(box([0.04, 0.012, 0.04], M(0x8c9196, { metalness: 0.8 }), [0.005, 0.016, 0])); }
    }
    if (mesh.isMesh && !Array.isArray(mesh.material)) edges(mesh, 0x111417); grp.add(mesh);
    grp.position.set(p.pos[0], p.pos[1], p.pos[2]);
    const sp = spread[p.g] || 1, gs = groupShift[p.g] || [0, 0, 0];
    const ex = new T.Vector3(p.pos[0] * (sp - 1) + gs[0], (p.g === 'deck' ? (p.pos[1] + 0.09) * 0.6 : 0) + gs[1], p.pos[2] * (sp - 1) + gs[2]);
    reg(p.id, grp, ex);
  });

  /* ---- CG marker + thrust plane ---- */
  const cgG = new T.Group();
  const cgS = new T.Mesh(new T.SphereGeometry(0.012, 20, 12), new T.MeshBasicMaterial({ color: 0xff7a1a, depthTest: false }));
  cgS.renderOrder = 10; cgG.add(cgS);
  const axisL = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0.25, 0), new T.Vector3(0, -0.45, 0)]), new T.LineDashedMaterial({ color: 0xff7a1a, dashSize: 0.015, gapSize: 0.01, depthTest: false }));
  axisL.computeLineDistances(); axisL.renderOrder = 9; cgG.add(axisL);
  const thrustDisc = new T.Mesh(new T.RingGeometry(0.0, R + 0.19, 64), new T.MeshBasicMaterial({ color: 0x3fc1b0, transparent: true, opacity: 0.06, side: T.DoubleSide, depthWrite: false }));
  thrustDisc.rotation.x = -Math.PI / 2; thrustDisc.position.y = 0.066; cgG.add(thrustDisc);
  scene.add(cgG);

  /* ---- view modes ---- */
  let mode = 'assembled', explodeT = 0, explodeTarget = 0, spin = true, selected = null;
  function applyMode() {
    explodeTarget = mode === 'exploded' ? 1 : 0;
    mats.forEach(m => {
      const isShell = m.userData.shell;
      m.clippingPlanes = (mode === 'cutaway' && isShell) ? [clip] : null;
      m.wireframe = false;
      if (mode === 'xray') { const fade = isShell || m.userData.fade; m.transparent = fade; m.opacity = fade ? 0.1 : 1; m.depthWrite = !fade; }
      else if (mode === 'exploded' && isShell) { m.transparent = true; m.opacity = 0.18; m.depthWrite = false; }
      else { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
      m.needsUpdate = true;
    });
  }
  applyMode();

  const faults = { parts: new Set(), motors: new Set() };
  function highlight(pid) {
    const own = m => { const c = m.clone(); mats.push(c); return c; };
    Object.entries(groups).forEach(([k, v]) => v.grp.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); o.userData.ownMat = true; }
      // which motor arm does this mesh belong to? (motors / props / ESCs are indexed children)
      let idx = -1; if (k === 'motor' || k === 'prop' || k === 'esc') { let q = o; while (q.parent && q.parent !== v.grp) q = q.parent; idx = v.grp.children.indexOf(q); }
      const bad = faults.parts.has(k) || (idx >= 0 && faults.motors.has(idx));
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.emissive) m.emissive.setHex(bad ? 0x9a0f08 : k === pid ? 0x7a3300 : (m.userData.baseE || 0)); });
    }));
    applyMode();
  }

  /* ---- picking ---- */
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const m0 = o => Array.isArray(o.material) ? o.material[0] : o.material;
    const hits = ray.intersectObjects(root.children, true).filter(hh => hh.object.isMesh && !(m0(hh.object).transparent && m0(hh.object).opacity < 0.3));
    if (mode === 'cutaway') for (let i = hits.length - 1; i >= 0; i--) { if (m0(hits[i].object).userData.shell && hits[i].point.z > 0) hits.splice(i, 1); }
    const pid = hits.length ? hits[0].object.userData.pid : null;
    select(pid);
  });
  function select(pid) { selected = pid; highlight(pid); onPick && onPick(pid); }

  /* ---- loop ---- */
  const tmp = new T.Vector3();
  let last = performance.now(), visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(host);
  function frameLoop(now) {
    requestAnimationFrame(frameLoop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    explodeT += (explodeTarget - explodeT) * Math.min(1, dt * 5);
    Object.entries(groups).forEach(([pid, v]) => {
      v.grp.position.copy(v.base).addScaledVector(v.ex, explodeT);
      if (pid === 'motor' || pid === 'esc') v.grp.children.forEach(ch => { if (!ch.userData.home) ch.userData.home = ch.position.clone(); ch.position.copy(ch.userData.home).addScaledVector(ch.userData.dir, explodeT * (pid === 'motor' ? 0.1 : 0.05)); if (pid === 'esc') ch.position.y = ch.userData.home.y - explodeT * 0.04; });
    });
    if (groups.prop) groups.prop.grp.children.forEach((pr, i) => {
      const m = groups.motor.grp.children[i]; pr.position.x = m.position.x; pr.position.z = m.position.z;
      if (spin && !faults.motors.has(i) && !matchMedia('(prefers-reduced-motion: reduce)').matches) pr.rotation.y += pr.userData.dirSpin * dt * 38;
    });
    controls.update();
    renderer.render(scene, camera);
    if (api.onFrame) api.onFrame();
  }
  requestAnimationFrame(frameLoop);

  new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(host);

  const api = {
    setMode(m) { mode = m; applyMode(); highlight(selected); },
    setSpin(s) { spin = s; },
    setCG(cg) { cgS.position.set(cg[0], cg[1], cg[2]); },
    setGear(drop) { buildGear(drop); },
    setFaults(f) { faults.parts = new Set(f.parts || []); faults.motors = new Set(f.motors || []); highlight(selected); },
    rebuild(pid) {
      const v = groups[pid], p = SAX.PARTS.find(q => q.id === pid); if (!v || !p || !PB[pid]) return;
      v.grp.clear(); v.grp.add(PB[pid]()); v.grp.traverse(o => { o.userData.pid = pid; });
      v.base.set(p.pos[0], p.pos[1], p.pos[2]); v.grp.position.copy(v.base); highlight(selected);
    },
    select,
    mode: () => mode,
    projectAll() { const out = []; Object.keys(groups).forEach(pid => { const s = this.project(pid); if (s && s.z < 1) out.push(Object.assign({ pid }, s)); }); return out; },
    project(pid) {   // screen position of a part for the callout
      const v = groups[pid]; if (!v) return null;
      const bb = new T.Box3().setFromObject(v.grp); bb.getCenter(tmp); tmp.project(camera);
      const r = renderer.domElement;
      return { x: (tmp.x + 1) / 2 * r.clientWidth, y: (1 - tmp.y) / 2 * r.clientHeight, z: tmp.z };
    },
    view(name) {
      const v = { iso: [0.95, 0.42, 1.05], front: [1.35, -0.05, 0.0], side: [0, -0.05, 1.4], top: [0.001, 1.5, 0], under: [0.5, -0.9, 0.6] }[name];
      if (v) { camera.position.set(v[0], v[1], v[2]); controls.target.set(0, -0.1, 0); }
    }
  };
  return api;
};

/* SAADAXA digital twin — data layer
   Every component: mass (g, each), power (W, typical each), position (m, x fwd / y up / z right,
   origin = centre of rotor-arm plane), box size (m), source and confidence.
   Source rule: patent > Seva budget; user decisions (Waveshare LWIR, 2 batteries) override both.
   conf: 'ds' = datasheet / store listing, 'calc' = calculated here, 'est' = engineering estimate. */
window.SAX = window.SAX || {};

SAX.FRAME = { wheelbase: 0.680, armR: 0.340, propIn: 15, plateR: 0.125, gear: 0.44 };   // gear = leg drop below the lower plate (m)
// Vivaldi antenna: L = taper length (along the beam), H = aperture height. Default = CAD size (120 × 100 mm).
SAX.VIV = { L: 0.12, H: 0.10, sub: 'RO3010' };
SAX.SUBSTRATES = {
  FR4:    { name: 'FR-4', er: 4.4, t: 1.6, rho: 1.85, col: 0x3d7a3c },
  RO4360: { name: 'Rogers RO4360G2', er: 6.15, t: 1.524, rho: 2.16, col: 0xb8956a },
  RO3010: { name: 'Rogers RO3010', er: 10.2, t: 1.27, rho: 2.8, col: 0xe6dfcd }
};

SAX.GROUPS = {
  frame:  { name: 'Airframe & propulsion', col: '#7d8a91' },
  top:    { name: 'Top avionics (on hub)', col: '#6aa8ff' },
  deck:   { name: 'Pod upper deck — power electronics & compute', col: '#3fc1b0' },
  batt:   { name: 'Pod lower deck — batteries', col: '#f2b84b' },
  under:  { name: 'Under-pod sensors & aid hook', col: '#ff7a1a' },
  comms:  { name: 'Communication', col: '#c08cff' },
  struct: { name: 'Structure & wiring', col: '#5c666c' },
  load:   { name: 'Aid payload', col: '#ff5a4f' }
};

SAX.PARTS = [
  // ---------- airframe & propulsion ----------
  { id:'frame', g:'frame', name:'Hexacopter frame', model:'Tarot 680 PRO (TL68P00), carbon, foldable, T landing gear',
    qty:1, m:810, p:0, conf:'ds', src:'Budget #1 (frame); 680 mm wheelbase per patent',
    pos:[0,-0.06,0], iface:'—', note:'810 g net (store listing). Mass spread over plates, arms and gear; CG taken 6 cm below arm plane because of the gear.' },
  { id:'motor', g:'frame', name:'BLDC motor ×6', model:'650 KV outrunner, 4006-class (patent)', qty:6, m:85, p:'hover', conf:'est',
    src:'Patent: 650 KV. Budget listed 3515 400KV — patent wins', pos:'arms', iface:'3-phase from ESC',
    note:'Power is not fixed: the physics engine shares hover power across the six motors.' },
  { id:'esc', g:'frame', name:'ESC ×6', model:'30 A BLHeli32, DSHOT300, RPM telemetry', qty:6, m:25, p:0, conf:'est',
    src:'Patent: 30 A BLHeli32. Budget listed 40 A Reflex — patent wins', pos:'armsMid', iface:'DSHOT300 + bidirectional RPM',
    note:'Switching loss is inside the motor+ESC efficiency η used by the physics engine.' },
  { id:'prop', g:'frame', name:'Propeller ×6', model:'15×5 carbon (CW/CCW)', qty:6, m:22, p:0, conf:'est',
    src:'Patent + budget #4: 15 inch', pos:'props', iface:'—',
    note:'On a 680 mm hex, neighbouring motors are 340 mm (13.4") apart, so 15" blades overlap. Shown as a warning in Physics.' },

  // ---------- top avionics ----------
  { id:'fc', g:'top', name:'Flight controller', model:'Pixhawk 2.4.8, ArduCopter 4.x, EKF3', qty:1, m:38, p:1.5, conf:'est',
    src:'Patent (budget listed Pixhawk 6C — patent wins)', pos:[0,0.035,0], size:[0.08,0.016,0.05], col:'#2b2f33',
    iface:'TELEM2 UART MAVLink 2.0 ↔ Pi 5; MAIN OUT 1–6 DSHOT; GPS/I2C/CAN' },
  { id:'gnss', g:'top', name:'RTK GNSS receiver', model:'u-blox ZED-F9P rover + compass, on mast', qty:1, m:70, p:0.7, conf:'est',
    src:'Patent: RTK GNSS (budget listed M10 standard GPS — patent wins)', pos:[-0.06,0.15,0], size:[0.08,0.02,0.08], col:'#e9eef0', shape:'puck',
    iface:'UART 5–10 Hz fixes, HDOP/fix status' },
  { id:'rx', g:'top', name:'RC receiver', model:'ExpressLRS 2.4 GHz', qty:1, m:2, p:0.25, conf:'est',
    src:'Budget #7 (safety pilot link)', pos:[0.07,0.03,0.06], size:[0.02,0.006,0.015], col:'#111',
    iface:'CRSF/SBUS → Pixhawk RC IN' },
  { id:'pm', g:'top', name:'Power module', model:'Pixhawk PM (V/I sense, 5 V)', qty:1, m:25, p:0.3, conf:'est',
    src:'Patent Fig. 17', pos:[-0.05,0.03,-0.06], size:[0.04,0.012,0.025], col:'#c43b3b', iface:'POWER port' },

  // ---------- pod upper deck: power electronics + compute ----------
  { id:'pdb', g:'deck', name:'Power distribution + 5 V 5 A BEC', model:'PDB, XT90, silicone wire, BEC', qty:1, m:60, p:'bec', conf:'est',
    src:'Budget #8', pos:[0,-0.125,0], size:[0.11,0.01,0.11], col:'#7a5a2a',
    iface:'22.2 V bus → ESCs; 5 V → Pi 5, sensors', note:'Power shown = conversion loss of the BEC (85 % efficient) on the 5 V load.' },
  { id:'pi', g:'deck', name:'Companion computer', model:'Raspberry Pi 5 8 GB + active cooler', qty:1, m:59, p:12, conf:'est',
    src:'Patent + budget #17', pos:[0.055,-0.085,0], size:[0.085,0.02,0.056], col:'#1f7a3a',
    iface:'USB3: D435i · USB: LWIR, Wi-Fi, mic · UART: Pixhawk, LoRa',
    note:'Runs YOLOv8n INT8, ORB-SLAM3, LoRa manager. Perf-mode draw est. 12 W (patent budget: 15 W incl. peripherals).' },
  { id:'nvme', g:'deck', name:'NVMe HAT + 256 GB SSD', model:'M.2 HAT, 256 GB', qty:1, m:35, p:2.5, conf:'est',
    src:'Budget #18', pos:[0.055,-0.108,0], size:[0.085,0.01,0.056], col:'#264a3a', iface:'PCIe x1' },
  { id:'lora', g:'deck', name:'LoRa transceiver', model:'Reyax RYLR998 (SX1276), 865 MHz', qty:1, m:7, p:0.3, conf:'est',
    src:'Patent + budget #19', pos:[-0.085,-0.08,0.035], size:[0.03,0.008,0.02], col:'#2d6cc0',
    iface:'UART (AT commands) ↔ Pi 5; SMA → Vivaldi', note:'Average power assumes ~10 % TX duty at +22 dBm.' },
  { id:'wifi', g:'deck', name:'Wi-Fi adapter', model:'Dual-band long-range USB (2.4/5.8 GHz)', qty:1, m:35, p:2.5, conf:'est',
    src:'Budget #21', pos:[-0.085,-0.08,-0.035], size:[0.05,0.015,0.02], col:'#333',
    iface:'USB → Pi 5; carries video, audio, telemetry' },
  { id:'amp', g:'deck', name:'Audio amplifier + USB mic', model:'Class-D amp, electret mic in baffle', qty:1, m:25, p:1, conf:'est',
    src:'Budget #23 / Patent claim 7', pos:[-0.02,-0.085,-0.045], size:[0.04,0.01,0.03], col:'#444', iface:'USB audio / I2S' },

  // ---------- pod lower deck: batteries ----------
  { id:'battA', g:'batt', name:'Battery A', model:'Tattu G-Tech 6S 10 000 mAh 25C (22.2 V, 222 Wh)', qty:1, m:1400, p:0, conf:'ds',
    src:'Budget #5; 2 on board per user', pos:[0,-0.172,0.036], size:[0.165,0.059,0.064], col:'#d9b23a',
    iface:'XT90, parallel with B', note:'1400 g ±20 g (Tattu 10 000 mAh 6S 25C listing). 165×64×59 mm.' },
  { id:'battB', g:'batt', name:'Battery B', model:'Tattu G-Tech 6S 10 000 mAh 25C (22.2 V, 222 Wh)', qty:1, m:1400, p:0, conf:'ds',
    src:'Budget #5; 2 on board per user', pos:[0,-0.172,-0.036], size:[0.165,0.059,0.064], col:'#d9b23a',
    iface:'XT90, parallel with A', note:'Mirror of A about the centre line, so the two packs cancel any side-to-side CG shift.' },

  // ---------- under-pod ----------
  { id:'d435', g:'under', name:'RGB-D camera', model:'Intel RealSense D435i (RGB 69°×42°, depth 87°×58°, IMU)', qty:1, m:72, p:3.5, conf:'ds',
    src:'Patent + budget #15', pos:[0.10,-0.222,0], size:[0.025,0.025,0.090], col:'#1b1d20', shape:'d435',
    iface:'USB 3 → Pi 5, 30 FPS', note:'72 g (Intel). Tilted 30° down. Depth valid to ~10 m; used for SLAM, landing check and low-altitude ranging.' },
  { id:'lwir', g:'under', name:'LWIR thermal camera', model:'Waveshare Thermal-45 USB Camera (C): 160×120, 56°×45°, 8–14 µm, 9 FPS', qty:1, m:25, p:0.4, conf:'est',
    src:'User choice (replaces SC6700/Boson+ and budget Lepton 3.5)', pos:[0.065,-0.222,0.065], size:[0.03,0.025,0.03], col:'#3a3f44', shape:'lens',
    iface:'USB-C → Pi 5', note:'81 mA at 5 V (Waveshare). ±3.5 °C accuracy, hybrid microbolometer/thermopile. Mass est. (aluminium case).' },
  { id:'flow', g:'under', name:'Optical flow + lidar', model:'CubePilot HereFlow', qty:1, m:15, p:0.6, conf:'est',
    src:'Budget #13', pos:[-0.075,-0.218,0.04], size:[0.03,0.012,0.03], col:'#2a2a2a', iface:'CAN → Pixhawk' },
  { id:'luna', g:'under', name:'Downward rangefinder', model:'Benewake TF-Luna (0.2–8 m)', qty:1, m:5, p:0.35, conf:'ds',
    src:'Budget #14', pos:[-0.075,-0.218,-0.04], size:[0.035,0.012,0.021], col:'#2b4c7e', iface:'I2C/UART → Pixhawk' },
  { id:'servo', g:'under', name:'Release servo', model:'Metal-gear high-torque servo (MG996R class)', qty:1, m:55, p:0.2, conf:'est',
    src:'Budget #22 · geometry from SAADAXA_Hexacopter_Detailed.step', pos:[-0.030,-0.2295,0], size:[0.05,0.038,0.058], col:'#20232a', iface:'PWM 50 Hz from Pi 5 GPIO',
    note:'Underslung servo actuator housing, circuit cover and output shaft, taken from the STEP file. Drives the quick-release latch.' },
  { id:'hook', g:'under', name:'Quick-release latch + locking hook', model:'Latch frame, pivot pin, locking hook, 4 mounting bushes (STEP)', qty:1, m:60, p:0, conf:'est',
    src:'Budget #22 · geometry from SAADAXA_Hexacopter_Detailed.step', pos:[0,-0.2765,0], size:[0.064,0.022,0.08], col:'#9aa6ad', shape:'hook', iface:'Servo output shaft',
    note:'The latch rotates on its pivot pin; the locking hook holds the medical container lid until the servo opens it.' },
  { id:'spk', g:'under', name:'Loudspeaker', model:'Weatherised speaker, up to 95 dB SPL', qty:1, m:45, p:1, conf:'est',
    src:'Budget #23 / Patent claim 7', pos:[0.035,-0.218,-0.052], size:[0.04,0.012,0.04], col:'#151515', shape:'disc', iface:'From Class-D amp' },

  // ---------- comms ----------
  { id:'vivaldi', g:'comms', name:'Vivaldi tapered-slot antenna', model:'865 MHz end-fire PCB, 120×100 mm (CAD size)', qty:1, m:56, p:0, conf:'calc',
    src:'Patent claims 1, 3 + budget #20', pos:[-0.195,-0.13,0], size:[0.12,0.10,0.002], col:'#2f6b3a', shape:'vivaldi',
    iface:'SMA ← RYLR998', note:'Size from the STEP file (120 × 100 mm). Mass and gain are recalculated from the size and substrate you choose. Hangs from the rear wall of the pod; slot opens to the rear, tilted 15° down toward the launch point (vertical polarisation).' },

  // ---------- structure ----------
  { id:'pod', g:'struct', name:'Payload pod shell + 2 decks', model:'CF/PETG enclosure 260×150×160 mm, divider deck', qty:1, m:320, p:0, conf:'est',
    src:'User layout (covered pod, 2 sections)', pos:[0,-0.13,0], iface:'—' },
  { id:'damp', g:'struct', name:'Vibration-isolated shelf', model:'Silicone dampers, >30 Hz isolation', qty:1, m:30, p:0, conf:'est',
    src:'Patent (Fig. 19 description)', pos:[0,-0.045,0], iface:'—' },
  { id:'wire', g:'struct', name:'Wiring, connectors, mounts', model:'XT90/XT60, JST, USB, M3 hardware', qty:1, m:150, p:0, conf:'est',
    src:'Budget #8, #24', pos:[0,-0.08,0], iface:'—' },

  // ---------- payload ----------
  { id:'aid', g:'load', name:'Medical payload container', model:'Container 112×90×96 mm + lid, 4 captive screws, ID panel (STEP) — contents set by the payload slider', qty:1, m:130, p:0, conf:'est',
    src:'Geometry from SAADAXA_Hexacopter_Detailed.step · contents: NIDAR 200 g aid drop', pos:[0,-0.3385,0], size:[0.09,0.096,0.112], col:'#d94b40', iface:'Locking hook',
    note:'130 g is the empty container estimate; the aid contents are added from the payload slider. The whole container drops when the latch opens.' }
];

/* Sensor optics used by the physics + mission engines */
SAX.SENS = {
  rgb:   { name:'D435i RGB',   hfov:69, vfov:42, px:1280, fps:30 },
  depth: { name:'D435i depth', hfov:87, vfov:58, px:848,  fps:30, baseline:0.050, subpx:0.08, maxValid:10 },
  lwir:  { name:'Waveshare LWIR', hfov:56, vfov:45, px:160, fps:9, acc:3.5, band:[8,14] }
};

/* LoRa (patent: SX1276, SF9, BW125, CR4/5, 865 MHz) */
SAX.LORA = { f:865e6, sf:9, bw:125e3, cr:1, pre:8, txdBm:22, sens:{7:-123,8:-126,9:-129,10:-132,11:-134.5,12:-137} };

/* Disaster scenarios. amb = ambient/ground °C, sun = sun-heated surface °C, vis = optical visibility 0..1,
   alt = default survey altitude (m), elev = site elevation (m) for air density. */
SAX.SCEN = {
  flood: {
    name:'Flood', icon:'≈', alt:30, speed:6, wind:6, elev:20, amb:27, sun:30, vis:0.75, gpsRisk:'low', wifiRisk:'medium',
    lead:'RGB + LWIR (water is cool, people stand out)', pattern:'Parallel strips over the flooded block', aid:'Life-vest / water pouch drop',
    hazards:['Rain on lenses','Wind gusts 6–10 m/s','No dry landing zones','Cell towers flooded'],
    survivors:[{t:'rooftop'},{t:'rooftop'},{t:'tree'},{t:'water'},{t:'rooftop'},{t:'water'}],
    hot:0,
    steps:['Operator draws the flooded area on the app; server sends strips to the drone.','Drone flies parallel strips at 30 m; strip spacing comes from the narrowest detecting sensor (LWIR).','YOLOv8n flags people on rooftops; LWIR confirms body heat against 26 °C water.','Drone hovers, speaker tells the person help is coming, hook drops a life-vest or water.','Pin (lat/lon, priority) goes to the server, deduplicated, and appears on every rescue boat\'s app.','If Wi-Fi fails over open water, pins keep flowing over LoRa + Vivaldi to the boat team.'],
    rescuers:'Pinned rooftops and trees with headcount and priority, boat route, drop status.'
  },
  earthquake: {
    name:'Earthquake', icon:'⌇', alt:20, speed:4, wind:3, elev:900, amb:24, sun:38, vis:0.6, gpsRisk:'high (urban canyon, multipath)', wifiRisk:'medium',
    lead:'RGB + depth (debris geometry), LWIR for exposed heat', pattern:'Expanding square around reported collapses', aid:'Water + radio to trapped people',
    hazards:['Dust lowers visibility','GPS multipath between buildings','Aftershocks, falling debris','Concrete heated by sun looks warm'],
    survivors:[{t:'debris'},{t:'debris'},{t:'open'},{t:'debris'},{t:'open'}],
    hot:0,
    steps:['Responders mark collapse points; drone flies an expanding square at 20 m.','GPS drops between buildings → last fix latched as anchor, ORB-SLAM3 + ENU keep positions on the map.','RGB finds people in the open; depth shows voids in debris; LWIR only sees heat that reaches the surface.','Drone hovers over a void; speaker calls out, microphone listens for a reply (two-way voice).','Each pin carries its drift estimate, so teams know the search radius on the ground.','When GPS returns, drone re-anchors and drift resets to near zero.'],
    rescuers:'Pins with uncertainty circles, voice clips from voids, debris depth snapshots.'
  },
  wildfire: {
    name:'Wildfire', icon:'▲', alt:40, speed:5, wind:8, elev:600, amb:38, sun:55, vis:0.45, gpsRisk:'low', wifiRisk:'high (terrain, no infrastructure)',
    lead:'RGB + shape check; LWIR alone is unreliable (hot ground)', pattern:'Perimeter sweep, upwind side first', aid:'Smoke mask / water drop',
    hazards:['Smoke blocks RGB','Ground at 50–60 °C hides body heat','Thermal updraft and turbulence','LWIR saturates near flames'],
    survivors:[{t:'open'},{t:'vehicle'},{t:'open'},{t:'shelter'}],
    hot:9,
    steps:['Drone stays upwind and flies the fire perimeter at 40 m.','LWIR sees many hot spots: embers and sun-baked ground are as warm as people.','Only detections that RGB/shape also confirm become pins; others are logged as "heat only".','This is exactly the gap the Infrared Lab research targets (MWIR + LWIR band ratio).','Pins go out over LoRa — there is no Wi-Fi infrastructure in a forest.','Drone keeps a safe distance; battery reserve is raised because of turbulence.'],
    rescuers:'Confirmed people, separate list of heat-only alerts, fire-front snapshots.'
  },
  tsunami: {
    name:'Tsunami', icon:'∿', alt:35, speed:8, wind:9, elev:5, amb:29, sun:34, vis:0.7, gpsRisk:'low', wifiRisk:'high (coast destroyed)',
    lead:'RGB + LWIR over water and debris', pattern:'Long strips along the coastline', aid:'Flotation / radio',
    hazards:['Salt spray','Strong onshore wind','Further waves — keep altitude','Long distances along the coast'],
    survivors:[{t:'water'},{t:'debris'},{t:'water'},{t:'rooftop'},{t:'debris'},{t:'water'}],
    hot:0,
    steps:['Strips run along the coast, so one battery covers the longest stretch.','Cool sea water gives LWIR a strong contrast for people floating or clinging to debris.','Several drones relay each other\'s pins over the LoRa mesh (max 4 hops).','Drone drops flotation and keeps 35 m altitude because more waves may come.','Server merges pins from all drones and shows them on the coast-guard app.','If both links go silent for 60 s, the drone climbs and returns to launch.'],
    rescuers:'Coast-wide pin map, drift-corrected positions, which drone saw what.'
  },
  volcano: {
    name:'Volcanic eruption', icon:'◭', alt:45, speed:5, wind:7, elev:1500, amb:22, sun:45, vis:0.4, gpsRisk:'low', wifiRisk:'high',
    lead:'RGB; LWIR used only away from lava', pattern:'Evacuation-route sweep, keeping distance from vents', aid:'Respirator mask / water',
    hazards:['Ash on lenses and in motors','Thin air at altitude → more hover power','Lava and hot ash far hotter than people','SO₂ and lightning in the plume'],
    survivors:[{t:'open'},{t:'vehicle'},{t:'open'}],
    hot:7,
    steps:['Drone follows evacuation roads, never over the vent or plume.','Air at 1 500 m is ~14 % thinner, so the physics engine raises hover power and cuts endurance.','LWIR is swamped by hot rock; people are confirmed by RGB and shape.','Drone drops respirator masks to stranded groups.','Pins and road-blockage notes go to the server over LoRa.','Ash is abrasive: flights are short and the drone is inspected after each one.'],
    rescuers:'Stranded groups on evacuation routes, blocked roads, ash-free landing spots.'
  },
  landslide: {
    name:'Landslide', icon:'⟋', alt:25, speed:4, wind:5, elev:1100, amb:21, sun:26, vis:0.65, gpsRisk:'medium (steep valleys)', wifiRisk:'high (ridges block signal)',
    lead:'RGB + depth for mud and debris, LWIR for exposed heat', pattern:'Strips along the slide path, terrain-following', aid:'Water / radio',
    hazards:['Rain and mist','Valleys block GPS and radio','Mud cools exposed skin','Secondary slides'],
    survivors:[{t:'debris'},{t:'open'},{t:'debris'},{t:'shelter'},{t:'open'}],
    hot:0,
    steps:['Strips follow the slide path downhill; altitude follows the terrain (rangefinder + depth).','In deep valleys GPS weakens → anchored SLAM takes over.','A ridge blocks Wi-Fi → LoRa + Vivaldi, or a relay drone on the ridge, carries the pins.','Cool, wet ground gives good thermal contrast for exposed people.','Voice relay talks to people trapped in houses on the slide edge.','Ties in with GeoSentinel: its risk map can choose where the drone searches first.'],
    rescuers:'Pins along the slide path, blocked-road notes, drift circles where GPS was lost.'
  }
};

SAX.SURV_TYPES = {
  rooftop:{ vis:1.0, skin:1.0, label:'On rooftop' },
  tree:   { vis:0.6, skin:0.5, label:'In tree' },
  water:  { vis:0.8, skin:0.35, label:'In water (head/shoulders)' },
  open:   { vis:1.0, skin:1.0, label:'In the open' },
  debris: { vis:0.45, skin:0.3, label:'Partly under debris' },
  vehicle:{ vis:0.5, skin:0.35, label:'In/at vehicle' },
  shelter:{ vis:0.35, skin:0.25, label:'Under shelter' }
};

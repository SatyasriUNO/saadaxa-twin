# SAADAXA digital twin

Static website (no build step). Open `index.html` through any web server.

## Files
- `index.html` — page layout and styles
- `js/data.js` — every component (mass, power, position, source) and the six disaster scenarios. Edit masses here after weighing parts.
- `js/physics.js` — all formulas (rotor momentum theory, optics, RealSense depth error, LoRa time-on-air and range, Planck/mixed pixel, ENU→WGS84)
- `js/parts3d.js` — detailed 3D models of each component (Pi 5, Pixhawk, RealSense, Tattu packs, motors, props…)
- `js/twin3d.js` — the 3D scene, view modes, picking (three.js r128)
- `js/ops.js` — server twin (console, packets, database, health) and Android app twin
- `js/sim.js` — live mission simulation shared by drone, server twin and app twin
- `js/app.js` — buttons, sliders, charts, tables

## Run locally
cd saadaxa-twin
python3 -m http.server 8000
# open http://localhost:8000

## Deploy to Vercel (same way as your other sites)
cd saadaxa-twin
git init && git add . && git commit -m "SAADAXA digital twin"
git branch -M main
git remote add origin https://github.com/SatyasriUNO/saadaxa-twin.git
git push -u origin main
# then in vercel.com: Add New → Project → import saadaxa-twin → Framework: Other → Deploy

# FarmFusion – Phase 2
A zero-dependency local proof of concept for an integrated agricultural management system. Working name: FarmFusion.

## Online demo
Visit https://feligo1.github.io/farmfusion/ for the GitHub Pages edition. The web edition has separate pages for all five modules, editable records, CSV export, browser-local persistence, searchable registers, adjustable irrigation automation, timed virtual pump plans, and independent virtual sensor scenarios. No server, account or API key is required. Records and current simulation state are stored in the browser; they are not synced across devices. For local use of this edition, run `python -m http.server 8000 --directory docs` from the repository root and visit http://localhost:8000. The original Python-server prototype remains available below.

## Start on Windows
1. Extract this ZIP.
2. Ensure Python 3.10+ is installed (free: https://www.python.org/downloads/).
3. Double-click START.bat. The dashboard opens at http://127.0.0.1:8000.
4. Keep the command window open. Press Ctrl+C to stop it.
Alternatively, run `py -3 server.py --open` from this directory in PowerShell.

## Try the simulator
- Select **Dry soil**, enter Smart irrigation, then switch on automatic irrigation. Watch the virtual pump raise soil moisture and turn off at the upper demo threshold.
- In the web edition, save an irrigation plan then select Run plan to start the virtual pump. Every sensor step counts as one simulated minute; the pump stops at the end. Pause freezes the countdown. Manual pump mode cancels the timed plan.
- Select Crop disease risk, Livestock anomaly, Poor soil conditions or Storage risk to test each module's alert.
- Use Pause/Resume or Reset. Readings are generated while the dashboard polls the server.
- Crop photo preview accepts a local image but does not classify it.

## Architecture
Python standard-library HTTP server, JSON APIs, in-memory sensor simulator and threshold engine, HTML/CSS/JavaScript dashboard. Local binding only; no external network, subscriptions, API keys, equipment or database needed.

## Tests
Run `node test_virtual_sensors.js` for the web simulator (all scenario alerts, automation, timed plans, pause, cancellation) and `python -m unittest test_simulator.py` for the original Python simulator.

## Limitations
All sensor data are simulated. Rules are demo thresholds, not trained AI models, medical/veterinary diagnoses or agronomic recommendations. No image inference, hardware, shared cloud database or accounts yet. The web edition persists records in the current browser; the original Python simulator resets on restart. Next phases: calibrated field/animal data and validated models, durable database, MQTT device simulation, then optional physical sensors.

Software prototype cost: K0 assuming an existing computer and free Python installation; internet/data and electricity costs may still apply.

## Livestock identity research
Open Identity & traceability in the deployed workspace. For the model training, full-picture detector, phone validation and local recognition API, follow [research/README.md](research/README.md). The online app operates on browser-local records and a synthetic 1,200-animal benchmark; no model accuracy is claimed before dataset training.

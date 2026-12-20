# Livestock identity research — objectives and validation

## Start
FarmFusion online includes a browser-local registry, append-only vaccination/ownership/movement events, synthetic contact graph, comparison benchmark, spread trial simulator and a mocked USSD lookup. After one successful online visit, the service worker caches pages for offline use; browser storage is local, not remotely synchronized. Clear site data only after exporting records. There is no authoritative identity, account authentication or multi-device sync.

The recognition engine runs locally, not on GitHub Pages. In PowerShell from the repository root:
```powershell
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r research\requirements.txt
New-Item -ItemType Directory -Force research\data
Copy-Item "$HOME\Downloads\BeefCattle_Muzzle_database.zip" research\data\muzzles.zip
.venv\Scripts\python.exe -m research.dataset
.venv\Scripts\python.exe -m research.train --epochs 20 --shots 3
.venv\Scripts\python.exe -m research.server
```
Visit http://127.0.0.1:8765/traceability.html. The local browser origin has its own registry. Register animal IDs in Registry, select Biometrics, choose 3–5 different cropped muzzle photographs, and enrol. Match a later photo. The model uses a calibrated similarity threshold, never labels a candidate as confirmed ownership. No real datasets, model weights or enrolment vectors are committed.

The archive source is https://zenodo.org/records/6324361 (643.7 MB, 4,923 clean cropped photographs of 268 US cattle). Review dataset rights before reuse or publication. The provided download script verifies the published MD5. For a different labelled folder tree, use `--data PATH`.

## Research protocol
- Learned 128-dimensional normalized embedding; training labels are used only to learn the representation. Identity-disjoint training/calibration/test (seed 42); no test identities used to tune threshold. Held-out identities are partitioned into identities enrolled with 3–5 photos and independent unknown identities. Rank-1, correct acceptance, incorrect identity acceptance, rejection and unknown false acceptance are reported. The 95% / 90% figures are goals, not results. Run training to produce research/evaluation.json. Report data and train/test sizes with metrics. The random within-identity image split does not establish day-separated generalization.
- Image quality checks reject undersized, low-contrast, blurry and severely clipped photos; these heuristics are experimental.
- Full-camera detection needs manually annotated uncropped photos. A detector training command is implemented: `python -m research.detector annotations.csv`. CSV columns: animal,image,xmin,ymin,xmax,ymax,split. Coordinates are pixel locations after EXIF orientation; split=train/test and animal IDs must be disjoint. Test prints top-detection IoU≥0.5 recall. The cropped Zenodo data is not sufficient for this task. No camera detector is shipped or represented as trained.
- Independent phone validation: collect consented local cattle with known IDs, 3–5 enrol images, and later sessions with different phones plus unknown cattle. CSV columns animal,image,camera,session,role (enrol/query/unknown), paths relative to manifest. Use comparable identities across cameras. Run `python -m research.phone_eval phones.csv`. Report quality rejection rates, accepted-query correct matches, unknown false accepts and cross-camera gap; evaluate the ≤5 percentage-point target on comparable panels. No phone results exist yet. Crop each image or separately validate detector errors in the field.
- Record ownership, vaccination and movements in a portable browser-local register; event provenance is user-entered, not verified. USSD menu is simulated; real carrier integration and owner authentication require a partner.
- Trace 1,200 synthetic animals using time-respecting recorded same-site/same-day contacts. Results are potential contact links, not disease diagnoses. Spread trials use user-defined hypothetical transmission probability, not a calibrated disease model. Evaluation compares complete synthetic records, incomplete tag-only and assumed biometric recovery records. Coverage is relative to synthetic reference. Simulation assumptions: 15% tag unavailable per event, 90% hypothetical biometric recovery availability, not measured model performance.
- Field usability: obtain permission, have participants register an animal, record movement, retrieve status and interpret a trace. Record completion, elapsed time, errors and consented feedback; no human data collected yet.

## Tests
```
node test_trace_engine.js
node test_virtual_sensors.js
python -m unittest research.test_protocol
python -m unittest test_simulator.py
```
The pure evaluation protocol and graph can be tested without installing PyTorch (requires NumPy/Pillow). Actual training, model inference, detector and field usability are pending real inputs.

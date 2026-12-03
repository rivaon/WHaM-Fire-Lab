# WHaM Fire Lab

**Will, Husnain, Marzie**. Scientific exploration of stochastic bushfire spread and forest growth.

Open `WillHusnainMarzie-BushfireSpread/index.html` directly in a browser. It is a standalone HTML file with embedded styles and JavaScript, no external runtime dependencies and no server requirement. The workshop submission folder follows the requested naming scheme, and the HTML includes title, author and description metadata.

## Quick links

- [Use and deploy](docs/DEPLOYMENT.md)
- [Continue in another ChatGPT account](docs/HANDOVER.md)
- [Scientific model](docs/MODEL.md)
- [Validation and limitations](docs/VALIDATION.md)

## Features

- Editable 72 × 72 substrate and elevation grid with 20 m cells.
- Forest, grassland, fuel-free fire trails, roads, water and vulnerable houses.
- Wind speed and direction, relative fuel moisture, fuel amount, ignition and simplified ember spotting.
- Landscape, elevation, first-arrival and remaining-fuel layers.
- Seeded synchronous stochastic dynamics with finite fuel and explicit open boundaries.
- Active burning, affected area, consumed area, houses ignited, spotting counts and fuel conservation diagnostics.
- Twenty-seed paired moisture and time-step comparisons with raw CSV export.
- A separate four-neighbour, periodic Drossel–Schwabl growth/lightning mode.
- Keyboard map editing, playback, pause, reset and single stepping.
- In-app equations, parameter table, assumptions, tutorial and references.

## Run and develop

```sh
python3 build.py
node --test tests/model.test.cjs
node tests/experiments.cjs
```

Edit `page.html`, `style.css`, `model.js` and `app.js` inside the submission folder’s `src/` subfolder, then rebuild. `index.html` and `dist/index.html` are generated and committed so the application runs immediately after downloading. Python and Node are needed only for development and tests.

Physical controls reset the experiment. Playback speed changes only display pacing. Map editing resets the simulation but retains the edited map. Selecting a landscape generates a new map. In the forest experiment, ticks have no calendar-year interpretation.

## Scientific status

This is an original illustrative cellular automaton, not an implementation of an operational Australian fire spread model. Its wind, slope, fuel and ember coefficients are not calibrated. Model minutes and hectares are internally specified scales, not a validated forecast. Houses are simplified combustible cells, without radiation, structural vulnerability or firefighting. Forest regrowth is a separate conceptual mode.

See `docs/MODEL.md`, `docs/VALIDATION.md` and the full per-run results in `docs/time-step-results.json`. The tests validate rules and numerical bookkeeping, not predictive skill against a real fire. No claim is made to reproduce critical exponents from the 1992 paper.

## Sources

- Drossel, B. & Schwabl, F. (1992). Self-Organized Critical Forest-Fire Model. Physical Review Letters 69, 1629–1632. https://doi.org/10.1103/PhysRevLett.69.1629
- Alexandridis, A., Vakalis, D., Siettos, C. & Bafas, G. (2008). A cellular automata model for forest fire spread prediction: The case of the wildfire that swept through Spetses Island in 1990. Applied Mathematics and Computation 204, 191–201. https://www.sciencedirect.com/science/article/abs/pii/S0096300308004943
- Russo, L., Vakalis, D. & Siettos, C. (2013). Simulating the Wildfire in Rhodes in 2008 with a Cellular Automata Model. Chemical Engineering Transactions 35, 1399–1404. https://doi.org/10.3303/CET1335233
- Pruessner, G. & Jensen, H. J. (2002). Broken scaling in the forest-fire model. Physical Review E 65, 056707. https://doi.org/10.1103/PhysRevE.65.056707

The supplied Drossel–Schwabl paper and the accessible Russo et al. paper were read for this implementation. Alexandridis et al. is related bibliographic context, not a claimed full-text reproduction. The later scaling qualification was checked against the authors' abstract. Paper PDFs are not redistributed in this repository.

## Real-landscape fire experiment (development branch)

See [Phase 3a model and limits](docs/PHASE3.md). The geospatial viewer now includes a deterministic, uncalibrated arrival-time baseline using prepared land cover and elevation. The original standalone experiment is unchanged.

## Scientific research runner

See [SCIENCE.md](docs/SCIENCE.md) for the empirical grass and dry-eucalypt forward-rate experiment, explicit fuel/weather inputs, historical mask scoring and ensemble diagnostics. The interactive baseline is unchanged. No operational use or empirical validation is claimed.

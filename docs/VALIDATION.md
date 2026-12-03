# Validation report

Validation performed on 3 December 2026.

## Automated rules

All 14 Node tests pass. They cover reproducibility, long-run 32-bit random state, exact constant-hazard half-step composition, zero fuel, complete wetness, noncombustible substrates, direct barrier blocking, fuel conservation, wind and slope direction, synchronous propagation, ember crossing and the forest-growth rules. Full output is in `test-output.txt`.

## Numerical sensitivity experiment

Twenty seeds (42 through 61) for each combination. Same 72 × 72 map generated with seed 42, ignition at the western side, wind 12 km/h toward east, moisture index 0.18, fuel multiplier 1 and spotting enabled. Horizon is 60 model minutes. Area includes burning cells.

| Map | Step | Mean area (ha) | SD (ha) | Min (ha) | Max (ha) | Still active | Boundary reached |
|---|---:|---:|---:|---:|---:|---:|---:|
| forest | 0.25 | 195.278 | 3.407 | 188.88 | 200.96 | 20/20 | 20/20 |
| forest | 0.125 | 198.286 | 4.003 | 190.56 | 205.28 | 20/20 | 20/20 |
| forest | 0.0625 | 190.238 | 44.870 | 0.04 | 204.40 | 19/20 | 19/20 |
| valley | 0.25 | 92.622 | 10.233 | 75.24 | 115.76 | 20/20 | 20/20 |
| valley | 0.125 | 91.952 | 8.532 | 72.20 | 107.52 | 20/20 | 20/20 |
| valley | 0.0625 | 92.506 | 7.284 | 79.28 | 104.80 | 20/20 | 20/20 |

The valley means are close across these steps, but this is not a convergence proof. The forest results include a rare early extinction at the smallest step. Random draws differ across discretisations, and 20 trials cannot precisely estimate rare extinction probabilities. Domain-boundary contact is widespread and nearly all runs are still active, so these summaries must not be interpreted as final fire size or unlimited-domain spread. A larger domain, more seeds and spatial-resolution tests are needed before stronger numerical claims.

## Browser checks

Verified initial rendering, single-step time changes, run/pause, a completed 20-pair moisture comparison, forest mode and one update, keyboard substrate painting, no ignition after painting water over the ignition point, landscape reset and arrival-time layer switching. Fixed canvas sizing so the pointer coordinate system matches the displayed square map. No application error was identified in the inspected browser logs; extension metadata errors were present. Responsive CSS is supplied but a dedicated mobile-device test was not performed.

The default browser moisture comparison gave mean areas of 92.62 ha at index 0.18 and 51.25 ha at index 0.28, with a paired mean change of -41.37 ha. All 20 pairs were still active at 60 minutes and had domain contact. This is a model demonstration, not an empirical finding about real fires.

## Not validated

No observed fire perimeter, measured weather, real fuel moisture, real terrain, empirical rate of spread, firefighter strategy, house loss prediction, critical exponent or calendar-year regrowth curve has been validated. The included paper's numerical figures were not reproduced. CSV export is implemented with complete metadata; downloads were not separately round-trip tested in the browser.

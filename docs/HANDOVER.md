# WHaM Fire Lab: handover for the next ChatGPT account

## Start here

Repository: https://github.com/rivaon/WHaM-Fire-Lab

Team: Will, Husnain, Marzie. WHaM combines their names. Owner: rivaon.

Read this file, `README.md`, `docs/MODEL.md`, `docs/VALIDATION.md`, then the implementation and tests before editing. Do not rebuild from scratch. Continue on `feature/scientific-fire-model`; keep `main` as the working release.

The user wants a scientific, interactive bushfire spread app with detailed diagnostics, suitable for a workshop. Follow the workshop sequence: establish expected behaviour, explain model assumptions, implement, test, then explain results. Keep explanations clear and do not use em dashes.

## Current implementation

- Browser-only app, no dependency installation, no backend, no API keys.
- Standalone generated HTML. Entry point for workshop submission: `WillHusnainMarzie-BushfireSpread/index.html`.
- Editable 72 × 72 synthetic landscape with 20 m cells, six substrates, ignition and elevation brushes.
- Eight-neighbour stochastic short-term spread, open boundaries, finite fuel, wind and slope multipliers, relative moisture and simplified spotting.
- Houses are combustible cells; there is no calibrated building-loss, radiation or suppression model.
- Separate Drossel–Schwabl experiment: four neighbours, periodic boundaries, tree growth p, lightning f and synchronous updates.
- Seeded runs, playback, single stepping, fuel balance, burned/affected area, active fire, houses and spotting diagnostics.
- Twenty-seed paired moisture and half-time-step comparisons, full map/settings metadata and time-series CSV exports.
- In-app tutorial, equations, substrate parameter table and literature links.

## Files and build contract

| File | Purpose |
|---|---|
| `WillHusnainMarzie-BushfireSpread/src/model.js` | Both model engines and seeded random generator; CommonJS export for tests |
| `WillHusnainMarzie-BushfireSpread/src/app.js` | Browser controls, editing, rendering, comparisons and CSV |
| `WillHusnainMarzie-BushfireSpread/src/page.html` | HTML template, tutorial, equations and sources |
| `WillHusnainMarzie-BushfireSpread/src/style.css` | Responsive styling |
| `build.py` | Generates three identical standalone app entry points |
| `index.html` | GitHub Pages entry point at repository root |
| `dist/index.html` | Generic static-host entry point |
| `tests/model.test.cjs` | Fourteen model and reproducibility tests |
| `tests/experiments.cjs` | 120-run numerical sensitivity experiment |
| `docs/time-step-results.json` | Raw numerical experiment results |
| `docs/VALIDATION.md` | Results, interpretation and untested aspects |

Edit the source files, not generated HTML. Run:

```sh
python3 build.py
node --test tests/model.test.cjs
```

Run `node tests/experiments.cjs` after changes that alter numerical behaviour, then update `docs/VALIDATION.md` and summaries to match. Do not claim old experiment results apply to a changed model. Keep all generated HTML copies in the commit. The workshop folder must retain its name, `index.html` and author metadata.

## Scientific assumptions to preserve or explicitly revisit

The spread equation and coefficients are original illustrative assumptions, not calibrated Australian fire physics. Wind bearing is direction of travel, clockwise from north, not meteorological wind-from direction. Moisture is an index from zero to one, not measured fuel moisture percentage. Time is labelled model minutes. The 1992 mode uses abstract ticks, not years.

Newly ignited cells cannot spread in the same step. Burning source exposure is limited to its remaining active duration. No short-term regrowth. The same seed and settings reproduce a run, but different time steps consume different random draws. Matched seeds do not provide fully aligned common random numbers after trajectories diverge.

The original Drossel–Schwabl paper was supplied and read. Russo et al. (2013) was read for spatial modelling context. Alexandridis et al. (2008) is bibliographic context, not a full-text reproduction. Later work challenges simple critical scaling. No paper figure or critical exponent has been reproduced here.

## Validation and known limitations

Fourteen tests passed before handover. Browser checks covered rendering, run/pause, single step, keyboard painting, mode switching, arrival-time view and a completed paired comparison. Dedicated mobile testing and browser CSV round-trip verification remain outstanding.

The 120-run study uses two maps, three time steps and 20 seeds. Nearly all runs reach boundaries and remain active at the 60-minute cutoff. This restricts conclusions about final area and convergence. The smallest-step forest set includes one early extinction. No real fire, observed perimeter, physical rate of spread or structural-loss data have been validated.

The original implementation has no scenario import UI or saved experiment collection. Long forest-mode runs accumulate history indefinitely. Visual overlays do not yet include fully labelled continuous colour bars. Improving these is useful before adding complexity.

## Prioritised improvements to discuss with the user

1. Add scenario JSON save/load and import validation, with a versioned schema and a reproducible replay test. Preserve substrate, terrain, ignition, seed and controls.
2. Improve scientific diagnostics: arrival/elevation/fuel colour bars, plotted-axis labels, remaining-fuel distributions, ensemble burn-probability maps and uncertainty intervals. Distinguish Monte Carlo uncertainty from physical-model uncertainty.
3. Run larger-domain and spatial/time-resolution studies, more seeds near extinction thresholds and controlled no-spotting experiments. Prevent boundary saturation from hiding numerical sensitivity.
4. Move ensemble runs into a Web Worker with cancellation and progress; bound or decimate long-run history. Add browser CSV tests and mobile interaction checks.
5. Add separately documented firefighter/resource and building-vulnerability experiments if requested. Do not imply realistic response or losses without evidence and calibration.
6. Only then consider real DEM/fuel/weather inputs, validated spread models and comparison to independent observations. Keep original illustrative and calibrated modes clearly distinct.

These are proposed next steps, not completed features or approved numerical changes. Ask which scientific question to prioritise before implementing a major new model.

## Account and hosting portability

A public repository can be read from another account. Committing still requires that account's GitHub connector to have access to rivaon/WHaM-Fire-Lab, or a local authenticated Git session. Do not assume the old ChatGPT account's connected tools, conversation memory or private hosting permissions transfer.

The earlier private ChatGPT Sites preview belongs to the originating account. This repository is independent of that service: no account-specific hosting manifest is included. See `docs/DEPLOYMENT.md` for local use and public GitHub Pages deployment.

Never copy credentials from the old conversation into this repository, handover prompt, source, logs or new conversation. If authentication is needed, use the new account's connector or a secure sign-in flow.

## Prompt to paste into the new account

> Continue WHaM Fire Lab from https://github.com/rivaon/WHaM-Fire-Lab on branch feature/scientific-fire-model. First read docs/HANDOVER.md, docs/MODEL.md, docs/VALIDATION.md and the source/tests. This is a scientific bushfire exploration app by Will, Husnain and Marzie. Preserve the working standalone HTML and workshop folder layout. Explain proposed model changes and their assumptions before implementation. Start by auditing the known limitations and asking me which improvement to prioritise. Run meaningful tests, rebuild generated HTML and commit approved changes. Do not treat the model as calibrated, do not claim old results apply after changing its rules, and do not use em dashes.

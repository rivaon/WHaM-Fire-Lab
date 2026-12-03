# Phase 3B / 4 research workflow (initial implementation)
This is an offline scientific experiment runner, not an operational or calibrated forecast. Existing browser baseline remains unchanged. No actual historical fire, weather, fuel inventory, population or structural-vulnerability records have been ingested or validated here.

## Published forward rates
Grass: Cheney, Gould & Catchpole (1998), DOI 10.1071/WF9980001, as reproduced with updated curing in Cruz et al. (2022), https://www.mdpi.com/2571-6255/5/2/55 Appendix A.3. Implemented three pasture classes, with eaten-out below 5 km/h rejected. Moisture 2–24% oven-dry basis; curing ≤20% stops propagation. Negative moisture factors are clamped to zero. Forest: Cruz (2021), Vesta Mk 2 user's guide section 9, https://www.researchgate.net/publication/357899479_The_Vesta_Mk_2_rate_of_fire_spread_model_a_user%27s_guide and Cruz et al. (2022) https://doi.org/10.1071/WF21068. Implemented dry-forest flat-ground head rate only, equations 3,4,8–12,14–17; WAF is the open/understorey wind divisor, surface fine fuel t/ha converted to kg/m² for rates, but t/ha retained in transition logit. The slope function of the guide is not implemented: the graph applies the existing illustrative directional slope modifier separately. Moisture and fuel availability clamped to [0,1] for round-off. Numerical parameter guards are software limits, not a claim of empirical validity; wet-forest adjustment not implemented. Vesta formulas require independent comparison with authoritative reference tables before scientific use. The forest model's phase probabilities are not ignition probabilities.

## Graph and weather
Explicit fuel raster codes: 0 excluded, 255 unknown, 1–99 refer to documented class table. Only DEA 111/112 with known DEM and mapped fuel are eligible; do not infer fuel from DEA alone. The class table provides measured/assumed curing, surface load, understorey height and WAF, with a source per class. The user must distinguish measured, modelled and assumed values in metadata. Weather is piecewise constant over elapsed minutes (10 m wind km/h, FROM grid north, fine dead moisture %, drought factor); common spatial weather is a limitation. For each edge, harmonic mean of published head rates is multiplied by an assumed directional factor exp(k U(cos delta-1)+slopeGain*angle), bounded exponent. Flat downwind equals head rate for homogeneous fuel. Time-dependent travel integrates distance across weather boundaries; no discontinuous departure-time shortcut. A front may wait through zero-rate intervals, so extinction/reignition is not physical. Conservative diagonal corner rule. The solver does not simulate fire-atmosphere feedback, discrete ember spotting, suppression or stochastic combustion. Vesta's head rate already incorporates some spotting effects implicitly; adding a separate ember module without calibration would risk double counting.

Optional Byram diagnostic: supplied heat yield (kJ/kg) × consumed mass (kg/m²) × mean incoming edge speed (m/s). This is a proxy, not observed head-fire intensity; unknown inputs/ignition intensity remain NaN. Optional class residence time adds an end-of-burning timestamp for illustrative active-window diagnostics; it does not constrain propagation. No structural damage or casualties predicted.

## Prepare and run
Use existing checksum-verified Phase 2 landcover and DEM. Prepare independently documented fuel code GeoTIFF (not supplied):
```sh
python scripts/prepare_science_input.py /path/to/fuel.tif research-inputs/fuel.u8 --kind fuel --source 'actual inventory reference' --vintage 'actual date' --licence 'actual licence'
node scripts/run_science.cjs research-inputs/config.json research-output/run-001
```
The preparer emits a binary and JSON descriptor; copy descriptor into config.fuel (paths relative to config). Example schema below is deliberately a template, not observed data or a runnable scenario. Use ignition indices exported from the browser and actual data sources. No default fuel values or ignition locations supplied.
```json
{
  "rasterManifest": "../geospatial/assets/manifest.json",
  "fuel": null,
  "classes": {},
  "weatherSource": null,
  "weatherVintage": null,
  "weather": [],
  "ignitions": [],
  "options": {"horizon":120},
  "observations": [],
  "ensemble": []
}
```
Remove empty ensemble key unless running an ensemble. Classes are keyed by raster integer ID, with model "grass", type "natural"/"cut"/"eaten", curing percent, source; or model "vesta-dry", load t/ha, height m, waf divisor, source. Optional consumed kg/m² and residence minutes. Options heat kJ/kg enables intensity. Weather entries require start, wind, from, moisture, drought. Ensemble is an array of explicit weather sequences, all with the same horizon, fuel and ignition; equal-weight member frequency is not a calibrated probability. No independent random distributions assumed.

## Historical verification and exposure
Obtain dated authoritative polygons from ACT 2003 Bushfire Data (https://www.data.act.gov.au/Justice-Safety-and-Emergency/2003_Bushfire_Data/sksx-b49e) or the national historical boundaries catalogue (https://ardc.edu.au/project/aggregated-and-harmonised-burnt-extent-fire-history-data-on-a-national-scale/). Final extents alone cannot validate arrival times. Rasterize on a documented coverage footprint, with 0 confirmed unburned, 1 burned, 255 unknown, then use preparer --kind observed. Each config.observations descriptor additionally needs minute relative to the ignition time. Match historical fuel, weather, domain and time, reserve independent events for evaluation, and report boundary/unknown contact. Current Western Canberra domain does not cover all of 2003 or Orroral. The runner calculates IoU, Dice, precision, recall, contingency counts and area ratio only over known observed coverage; null for undefined ratios. It does not claim that missing observation coverage is unburned. Population input must be already aligned counts per cell (not density); preparer rejects resampling to avoid silently losing people. Source ABS census mesh block counts: https://www.abs.gov.au/census/guide-census-data/mesh-block-counts/latest-release . Population sum in reached cells is screening only, not human harm; unknown reached cells counted separately.

## Outputs and tests
Outputs are little-endian float32 grids with NaN for undefined/unreached plus SHA-256 descriptors, report JSON with scenario, source metadata, domain and diagnostics. All output files remain local; use a directory outside Git or add to local ignore. Run node --test tests/science.test.cjs. Tests are synthetic analytical cases, not independent empirical validation. Actual data acquisition, browser integration, wet forests, spatially varying/time-varying fuel moisture, explicit spotting, structural vulnerability, historical holdout scores and calibration remain open gates.

### Import scientific results into the map
Run the CLI with the current code, then open the Phase 3B results panel in `/geospatial/`. Select the generated `report.json` together with one or more `.f32` files. The viewer checks the domain, land-cover and DEM hashes, output byte length and individual output hashes. It renders a separate aligned layer and hides the interactive baseline fire canvas while the imported layer is visible. It does not rerun or calibrate the research simulation. A report produced before the inputHashes addition must be regenerated. Full browser verification remains pending.

### Rasterize historical observations
Use `python scripts/rasterize_observed.py PERIMETER.geojson COVERAGE.geojson observed.u8 --crs EPSG:4326 --source 'perimeter reference' --coverage-source 'survey coverage reference' --vintage 'actual timestamp' --licence 'actual licence' --minute ELAPSED_MINUTES`. Replace every placeholder with verified metadata. Both geometries must use the declared CRS. A separately documented survey coverage polygon is mandatory; the script rejects observed burned cells outside it. It records raw input hashes and known-cell counts. It cannot establish whether the source survey actually confirms nonburned locations; that is the analyst's responsibility. No historical perimeter files are bundled.

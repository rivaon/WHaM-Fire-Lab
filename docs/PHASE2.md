# WHaM Fire Lab | Phase 2: Western Canberra

Will, Husnain and Marzie. Incremental geospatial prototype for research and education. Approved architecture: Python preprocessing and browser application. No calibrated fire-spread engine is included. The original application and release branch are not modified by this package.

## Install and open

The archive contains additive paths only. Extract its contents at the root of the repository on `feature/scientific-fire-model`, not over `main`. No existing application file is replaced. From the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/geospatial/ in a browser. The viewer attempts live ACT vector queries (suburbs and managed water assets); enable vegetation, transport centrelines or buildings on demand. No external map library or API keys. The base raster is unknown until prepared. Source access and CORS may fail; errors are displayed rather than silently substituting data. An offline browser requires the prepared cache. GitHub Pages deployment is separate; this package does not publish the app.

## Study area and provenance

The projected rectangle is EPSG:7855 (GDA2020 / MGA Zone 55), x=674000–698000 m, y=6080000–6098000 m, 800 columns by 600 rows at 30 m. Total area 432 km². Corner coordinates in `data/phase2-manifest.json` were verified using pyproj. The domain extends beyond the coverage of some ACT-only services. Missing coverage is not a nonflammable surface. Vector geometries are selected by intersection with the rectangle and clipped visually to the viewport; they are not analytically clipped. Source dates differ; this is a contemporary landscape exploration, not a reconstruction of 2003 or 2020. The source catalogue distinguishes sources identified from data actually acquired.

## Prepare real inputs

Install dependencies:

```sh
python -m pip install -r scripts/requirements-geospatial.txt
```

Cache the actual feature geometries from ACT Government services, subject to licence and network availability:

```sh
python scripts/prepare_canberra.py --vectors vegetation suburbs water
# Optional larger overlays:
python scripts/prepare_canberra.py --vectors roads buildings
```

The script retrieves IDs within the projected domain, fetches batches and rejects incomplete results or incorrect output CRS. It records access time and source. Check each item licence before redistributing the cache. Large services may take considerable time and browser SVG rendering may be slow. No geometries have been downloaded in the development environment.

Obtain a DEA Level 3 Collection 3 version 2.0.0 GeoTIFF (2024 is proposed) from https://knowledge.dea.ga.gov.au/data/product/dea-land-cover-landsat/ and a numeric DEM in metres from ELVIS (https://elevation.fsdf.org.au/) or the GA SRTM DEM catalogue (https://knowledge.dea.ga.gov.au/data/external-data/ga-srtm-1-second-dem/). Choose full-domain coverage or a correctly mosaicked input, not an arbitrary tile. Remote COG URLs may be supplied if independently verified. Do not use rendered hillshade or imagery as elevation. The DEM needs explicit NoData metadata; use actual source documentation to set it, not an arbitrary guessed value. Record actual publisher, URL, version, licence, vertical_datum and units in `dem-metadata.json`, with units `m`. No invented datum or source metadata is provided here.

```sh
python scripts/prepare_canberra.py --landcover /path/to/level3.tif --landcover-year 2024 --dem /path/to/dem.tif --dem-metadata /path/to/dem-metadata.json
```

The script uses nearest-neighbour categorical resampling and bilinear DEM resampling into the shared grid; slope and downslope aspect use central differences. Edge cells and missing neighbours remain unknown; flat aspect is undefined. It writes compact binary arrays, content hashes, metadata and coverage counts. The raster manifest preserves previously prepared layers on the same grid. New layers replace only their own entries; old content-addressed arrays may remain unreferenced. The browser verifies SHA-256 before loading each raster. Assets are excluded from Git by `geospatial/assets/.gitignore`. Do not publish derived assets without checking attribution and redistribution terms. The actual input filename/URL and CRS are recorded; raw input checksums and a complete reproducibility lockfile remain future work. Output may be tested with fixtures but must not be presented as observed data.

DEA level 3 codes 111,112,124,215,216,220 are retained as land cover, not fuel classes. Code 255 is NoData. Water includes the mapped water category, not an ocean mask. No road or water feature is treated as a physical fire barrier. Managed urban water assets are incomplete. Vegetation polygon colours are illustrative groupings of the mapped structure strings and are not calibrated fuel types.

## Area selection

Select an ACT suburb from the dropdown or click its polygon; alternatively draw a simple non-self-intersecting polygon. Invalid custom polygons are rejected. A cell-centre mask estimates area inside the domain, class areas and terrain summaries from valid raster values. It is not exact polygon intersection and excludes portions outside the study domain. Missing raster coverage is shown separately. Building/road/vegetation overlays are for display; no quantitative building count, vegetation-community proportions, population exposure, historical intersections or trends are calculated yet. Actual history is not ingested. A source link is provided for the 2003 event. No simulated losses or probabilities are displayed. Vector service data can be stale or change; review provenance before interpreting them.

## Verify and integrate

```sh
node --check geospatial/app.js
node --test tests/geospatial.test.cjs
python -m pytest tests/test_geospatial.py
# Existing repository tests, once merged:
node --test tests/model.test.cjs
```

Seven JS tests and five Python tests passed locally with explicitly synthetic fixtures. A Chromium smoke test was attempted but localhost navigation was blocked by the execution environment (ERR_BLOCKED_BY_ADMINISTRATOR). Real service responses, browser integration, runtime at full domain, and the original application regression tests have not been verified here. Before using the viewer for research, acquire actual input layers, validate CRS, extent, units, licensing and coverage, compare selected-area statistics with independent GIS calculations, and test browser performance. Do not start Phase 3 calibration until these checks are complete.

The GitHub connector returned 403 for both tree creation and a direct file write; no commit or branch change occurred. Local Git clone and dataset requests were blocked by DNS/network constraints. To integrate, first ensure the current branch is correct and there are no conflicting uncommitted edits, then copy the archive contents into the repository and review the additions:

```sh
git switch feature/scientific-fire-model
git status --short
# Extract this archive into the repository root, then run tests above.
git add geospatial scripts/prepare_canberra.py scripts/requirements-geospatial.txt data/phase2-manifest.json tests/geospatial.test.cjs tests/test_geospatial.py docs/PHASE2.md
git diff --cached --stat
git commit -m "Add Western Canberra geospatial Phase 2 prototype"
git push origin feature/scientific-fire-model
```

No changes to the original workshop entry point or generated files are needed. Data acquisition and historical validation remain the outstanding Phase 2 scientific work.

## December 3 audit and quick start

The earlier ZIP was missing the real raster assets. Use the official DEA Level 3 COG URL pattern documented at https://knowledge.dea.ga.gov.au/notebooks/How_to_guides/COG_overviews/ . The script now supports a year switch and windowed aligned reading:

```sh
python scripts/prepare_canberra.py --dea 2024
python scripts/prepare_canberra.py --vectors suburbs water vegetation
python -m http.server 8000
```

Run these separately: a failure in a vector request does not prevent a previously saved DEA raster from displaying. Open http://localhost:8000/geospatial/ and enable vegetation if desired. Actual COG access was not possible here; the URL is generated from DEA documentation, not a verified successful download. The suburb endpoint was updated to ACTGOV_DIVISIONS/FeatureServer/0, whose listed extent is larger than ACTGOV_DIVISION_Final. See https://services1.arcgis.com/E5n4f1VY84i0xSjy/ArcGIS/rest/services/ACTGOV_DIVISIONS/FeatureServer/0 . Managed water asset polygons can include vegetated wetlands and are not a water mask.

Optional browser test on your machine:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

The tests construct ephemeral synthetic fixtures; they do not ship as real inputs. The development branch remained at 13c150d810b0df877da4ebdcdcfa32155e9d17a8 when checked; the latest write attempt also returned 403. No GitHub commit was made.

## Terrain and interaction repair

From the development branch root, run `python scripts/prepare_canberra.py --terrain`. This discovers GA's SRTM numeric DEM assets via DEA STAC, aligns the intersecting tiles, and generates elevation, slope and aspect; it preserves existing land cover. See https://knowledge.dea.ga.gov.au/data/external-data/ga-srtm-1-second-dem/ and https://knowledge.dea.ga.gov.au/notebooks/How_to_guides/Downloading_data_with_STAC/ . Actual network acquisition is not yet verified in this environment. Review valid-cell counts and per-source metadata before using terrain scientifically.

The viewer now uses an explicit SVG interaction surface and screen-to-map transform, with visible vertices; restart, finish or Escape. Transport and building footprints use a separate high-resolution canvas rather than one DOM element per feature. The live query no longer refuses layers above 60,000 features; it checks feature IDs, splits transfer-limited batches and reports progress. For reliable repeat visits, prepare caches with `python scripts/prepare_canberra.py --vectors roads buildings`. Cache acquisition is still subject to ACT service availability and coverage. No building counts or fire losses are inferred. The updated browser smoke test includes a successful polygon over a suburb as well as an invalid polygon. Live downloads and browser tests are not claimed as passed until independently executed.

## ArcGIS geometry query transport repair

A user run retrieved road IDs successfully but received HTTP 404 on the first 500-ID GET request, consistent with a URL-length/proxy limitation. Geometry requests now use form-encoded POST (supported by the ArcGIS layer query API), start at up to 200 IDs, fall back to short GET requests if POST is rejected, split incomplete batches, and retry transient errors. Exact feature IDs and projected CRS are still checked before publishing a cache. The Python and live browser paths both use the new transport. Progress starts before the first batch. This is a targeted fix, not evidence of successful full-domain acquisition. See https://developers.arcgis.com/rest/services-reference/enterprise/query-feature-service-layer/ . Use a Conda Python with OpenSSL rather than macOS system Python if urllib3 warns about LibreSSL.

Phase 3a adds a separate deterministic arrival-time experiment in the same viewer. See [PHASE3.md](PHASE3.md). Existing geography preparation remains unchanged.

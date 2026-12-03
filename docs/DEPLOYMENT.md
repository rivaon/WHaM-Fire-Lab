# Use and deploy WHaM Fire Lab

## Open it locally

On the repository page, choose **Code > Download ZIP**, extract it and open the root `index.html` in a modern browser. No installation, server, credentials or network connection is needed to run the app.

1. Choose a landscape, seed, wind, moisture and fuel settings.
2. Press **Run simulation**, **Pause simulation** or **Single step**.
3. Use the brush to move ignition, paint substrates or raise/lower terrain. Editing resets the run.
4. Select elevation, arrival-time or fuel layers. Follow diagnostics below the map.
5. Run **Moisture +10 points** or **Halve time step** for a 20-pair comparison.
6. Export CSV to retain the run metadata and results.
7. Switch to **Forest growth & lightning** for the separate long-term conceptual experiment.

## Public GitHub Pages deployment

The root `index.html` is already built and `.nojekyll` disables Jekyll processing.

1. Open the repository **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main**, folder **/(root)**, and **Save**.
4. Wait for the Pages deployment to finish. Use the live URL shown in Settings > Pages.

The expected project URL is `https://rivaon.github.io/WHaM-Fire-Lab/`. This is an expected address, not proof deployment has been enabled or completed. The GitHub Actions tab shows deployment progress and errors. Publishing makes the app accessible to anyone.

Future commits to main update Pages. Source edits must be rebuilt with `python3 build.py` and the generated HTML committed before pushing. Development branch commits do not update the main-branch site until merged.

Official guidance: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Other static hosts and workshop submission

Upload the contents of `dist/` to any static hosting service. No server build command is needed if using the committed output. If a host builds from source, use `python3 build.py` and publish `dist`.

For the workshop, upload the entire `WillHusnainMarzie-BushfireSpread` folder. Its main page is `index.html`, supporting source files are in `src/`, and author/title/description metadata is embedded. Use relative paths for any future assets.

## Develop in a new environment

```sh
git clone https://github.com/rivaon/WHaM-Fire-Lab.git
cd WHaM-Fire-Lab
git switch feature/scientific-fire-model
python3 build.py
node --test tests/model.test.cjs
```

Python 3 and Node are development tools only. The app has no npm dependencies. Commit tested changes, push the feature branch and open a pull request to main when ready to release. See `HANDOVER.md` for priorities and scientific constraints.

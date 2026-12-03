# Model agreement and implementation specification

## Audience and purpose

The user requested a scientific app with detailed diagnostics and a public repository. The project name WHaM combines Will, Husnain and Marzie. The scientific question is how spatial fuel continuity, moisture, wind, slope and stochastic ignition affect spread and sensitivity to conditions.

## Workshop stages

1. Think first: stochastic grid-based simulation, aimed at a scientifically literate workshop audience. Define limiting cases before implementation.
2. Model specification: separate short-term spread from the 1992 growth/lightning model. Make every added rule explicit. The user selected a more scientific scope after the initial interview; detailed coefficients are modelling assumptions made by the implementation, not empirically fitted or individually approved by the user.
3. Design: controls beside an editable map, four summary diagnostics below it, time series and paired experiments, then an expandable tutorial and model specification. The map is the principal display. Layer views expose elevation, arrival and fuel.
4. Build, test, explain: offline standalone HTML, deterministic tests, seeded ensembles, half-step tests and documented limits.

## Bushfire rules

A 72 × 72 square grid has 20 m cells. Topography and substrates are synthetic. States are unburned, burning or consumed. Eight neighbours are considered; the domain is open, with no wrapping. Ignitions imposed by the user bypass moisture but require positive fuel.

For burning source i and unburned target j, the hazard per model minute is:

`lambda_ij = 0.22 * susceptibility_j * remainingFuel_j * (1-M)^2 * exp(0.065*U*cos(theta_ij) + 3*atan((z_j-z_i)/(20*r_ij))) / r_ij`

Here r is 1 for a cardinal neighbour and sqrt(2) for a diagonal. U is km/h; M is a unitless relative wetness index, not a gravimetric moisture fraction. Wind bearing is the direction of travel, clockwise from north. This differs from meteorological wind-from notation.

Integrate source hazard only over its remaining active duration within the step, then add all source contributions H. Target ignition probability is `1-exp(-H)`. All newly ignited cells are applied after exposures from the old state have been collected. They cannot spread within the same update. The exponential conversion is exactly compositional only for a fixed hazard, not for the full changing lattice state.

| Substrate | Initial relative fuel | Susceptibility | Burn duration at multiplier 1 |
|---|---:|---:|---:|
| Forest | 1 | 1 | 5 model min |
| Grassland | 0.45 | 1.35 | 1.5 model min |
| House | 0.8 | 0.55 | 7 model min |
| Trail, road, water | 0 | 0 | 0 |

Fuel is consumed at initial base fuel divided by base burn duration per model minute. The fuel multiplier changes initial amounts, duration and target hazard. No fuel returns in the short-term mode.

Each burning source launches at most one ember per update, with probability `1-exp(-0.06*(U/20)*activeDuration)`. A random landing direction lies within ±0.325 rad of the wind; distance is uniform from 3 to `7+0.5U` cells. Positive-fuel targets receive an ember hazard of `0.65*susceptibility*(1-M)^2`. Independent ember and direct decisions are combined with logical OR. Embers outside the grid are lost. Multiple landing hazards add. The reported spot count excludes targets also ignited directly in that update. These are original illustrative assumptions.

Houses are combustible cells. Their distance to vegetation operates only through adjacency and ember travel. There is no explicit radiative-distance model, firefighter or suppression module.

## Growth/lightning rules

The separate mode starts at 60% random tree occupancy. On a four-neighbour periodic grid, synchronous updates are: burning becomes empty; an old empty cell grows a tree with probability p; a tree with any burning neighbour ignites, otherwise it ignites with probability f. Growth and lightning are per tick. No wind, terrain, moisture or fuel modifiers apply. There is no mapping to years. Finite-size interactive experiments are not evidence of asymptotic criticality.

The original paper motivates separated timescales. Later work disputes simple scaling. This implementation reproduces the elementary rules, not the original numerical figures, exponents or limiting forest density.

## Expected limiting cases

- Zero fuel: no ignition, no spread.
- Wetness index one: no new ignition; the imposed source burns out.
- Flat homogeneous fuel, zero wind: equal cardinal edge rates. Stochastic realisations vary and square-grid anisotropy persists.
- Wind toward east: eastward rate exceeds westward rate with all else equal.
- Positive elevation change: greater rate than equal downhill change.
- Continuous noncombustible barrier: no direct crossing; spotting can cross.
- Burned fuel never increases. Initial fuel equals remaining plus consumed to roundoff.
- Growth mode with f = 0 and no initial burning: no fires.
- Growth mode with p = 0: no replenishment; with p = 1 all old empty cells grow.

## Numerical and interpretative limits

Time steps are configurable and a paired half-step experiment is supplied. Discrete generation timing, ember launch truncation and rate changes prevent exact pathwise equivalence at different steps. The grid is fixed; spatial-resolution convergence is not established. Domain contact is reported because it truncates the simulated front. Results at 60 model minutes may still be actively burning. Paired seeds provide reproducibility, not full common-random-number alignment once trajectories differ.

CSV metadata includes the entire map, initial ignition, seed and parameters. Replaying an edited landscape programmatically uses `new FireLab.FireModel(metadata.map, metadata.params)`, which copies ordinary JSON arrays into typed arrays. No browser storage or external services are needed for simulation.

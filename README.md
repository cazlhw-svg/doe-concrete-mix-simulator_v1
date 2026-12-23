# DOE/BRE Concrete Mix Design Visual Simulator (1 m³)

An interactive, mathematically auditable, client-side web simulator for normal concrete mix design using the **DOE/BRE method** (Teychenné et al., 1997 / BRE BR 331) with a live **1 m³ core cross-section** particle visualisation.

> **Educational & Portfolio Tool — Not for Construction Batching**
> This app uses summarised public references to BRE BR 331 (1997) and EN 206 Table F.1, clearly labeled surrogate curves for copyrighted charts (BR 331 Fig. 4 & Fig. 6), UK/EU ICE embodied-carbon midpoints, and editable placeholder HKD unit rates. Before specifying or batching real structural concrete in Hong Kong, verify all parameters against official standards (BS 8500-1, HK BD CoP 2013/2020, CS1:2010, HyD SDM / CEDD GS), supplier material test certificates, and physical trial mixes.

## Problem Statement

Static concrete mix calculators return a table of numbers without explaining *why* a mix behaves the way it does or *where* each table value comes from. This portfolio project makes the DOE/BRE procedure visually intuitive and fully auditable:

- Moving any slider (strength, slump, aggregate size, exposure class, air %, moisture) immediately updates a **deterministic seeded 250 × 250 mm core slice** of a 1 m³ block where coarse stones, fine sand grains, cement paste cloud opacity, water droplets, and entrapped air voids scale proportionally to normalized volume fractions.
- An **Audit Trail** displays every DOE stage with its formula, live substituted values, result, and source classification badge (`Standard summary`, `Paper value`, `Estimated surrogate`, or `User assumption`).
- A **Credits & Sources** panel lists all standards, peer-reviewed papers, gaps, conflicts, and copyright notices.

## Features

- **Inputs**: Characteristic strength ($f_{ck}$/$f_{cu}$), std. deviation $s$, margin factor $k$ (default `1.64`), cement class (`42.5` / `52.5`), test age (`3 / 7 / 28 / 91` days), max aggregate size (`10 / 20 / 40 mm`), crushed/uncrushed fine & coarse aggregate, slump slider (`0–180 mm` mapped to BRE bands + Vebe), EN 206 Table F.1 exposure class (`XC1–XS3` + custom override), `% passing 600 µm` (or manual fine% override), entrapped air %, moisture & absorption correction, specific gravities, trial-batch wet density yield check, and editable CO₂ / HKD unit rates.
- **Visual Simulation**: Smoothly animated HTML5 Canvas 2D core cross-section, deterministic Mulberry32 PRNG (zero random flicker), stacked 1.00 m³ volume bar, and a non-colour-only shape-symbol legend.
- **Sensitivity Charts**: Pure inline SVG curves for *Strength vs Free w/c* (with Table 2 anchor at `0.50` and durability cap line) and *Cement Content vs CO₂ & Est. Cost* (with HK `450` / `550 kg/m³` caps).
- **Exports & Printing**: Copy text summary, print-ready A4 white-background stylesheet (`Print / PDF`), and schema-validated / size-limited JSON preset export & import.

## Architecture

```mermaid
flowchart LR
  Data["src/data/doeTables.ts\n(Sourced tables, models, presets, APA bibliography)"] --> Engine["src/lib/doe.ts\n(Pure calculation engine, validation, clamping)"]
  Engine --> State["src/App.tsx\n(Single MixInput -> derived MixResult)"]
  State --> Inputs["InputPanel.tsx"]
  State --> Sim["CoreSection.tsx\n(src/lib/particles.ts seeded RNG)"]
  State --> Results["ResultsPanel.tsx"]
  State --> Charts["SensitivityChart.tsx"]
  State --> Audit["AuditTrail.tsx"]
  State --> Credits["CreditsPanel.tsx"]
  Engine --> Tests["src/lib/doe.test.ts\n(Vitest unit tests)"]
```

## Preset Test Cases

Four built-in presets demonstrate core DOE/BRE scenarios and edge cases:

1. **C30 Medium Slump (`c30_medium`)**: Baseline 20 mm crushed coarse + uncrushed sand, 45 mm slump, `XC4`, SSD aggregates.
2. **C50 Low w/c (`c50_high_cement`)**: 10 mm crushed, 100 mm slump, C50 — triggers high cement (`> 450` / `> 550 kg/m³`) warnings.
3. **Marine XS3 (`marine_xs3`)**: C25 structural concrete in coastal tidal/splash zone — durability `max w/c = 0.45` governs over strength w/c.
4. **Wet Stockpile Moisture Correction (`moisture_wet`)**: Worked example values from Baggio et al. (2023) — FA `5%` moisture / `0.7%` abs, CA `3%` moisture / `0.5%` abs.

*(Exact numerical outputs for manual checking are verified via `npm test` and recorded in the session walkthrough.)*

## Local Development

```bash
npm install
npm test       # run Vitest unit tests
npm run build  # TypeScript check + static production bundle in dist/
npm run dev    # local Vite dev server
```

## Security & Privacy Note

- **100% static client-side app**: No backend, accounts, database, API keys, cookies, analytics, trackers, or external CDNs/fonts.
- **Strict Content Security Policy (CSP)**: `connect-src 'none'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'none'`.
- **Safe input handling**: All numeric inputs are strictly clamped (`sanitizeMixInput`); no `dangerouslySetInnerHTML`, no `eval`. Imported JSON presets are data-only, size-limited (`8 KB` parser cap), and schema-validated.
- **Minimal pinned dependencies**: Only `react` and `react-dom` at runtime; `package-lock.json` committed. If you discover a security issue, please report it privately to the repository owner rather than opening a public issue.

## Known Gaps, Surrogates & Copyright Notices

- **BRE BR 331 Fig. 4 (w/c–strength) & Fig. 6 (fine% charts)** are copyrighted graphical charts. This simulator uses an Abrams-law surrogate (`B = 16`) anchored exactly at BR 331 Table 2 (`w/c = 0.50`) and a monotonic parametric surrogate for fine aggregate %, with manual override available. Neither is a verbatim copy.
- **Durability exposure limits** use informative EN 206 Table F.1 summaries rather than full cover-dependent BS 8500-1 tables or HK BD CoP Table 4.2 / HyD SDM 120-year marine specifications.
- **Embodied CO₂ & HKD prices**: CO₂ defaults use ICE v3/v4 UK/EU midpoints (replace with HK CIC Carbon Assessment Tool EPDs). HKD prices are illustrative editable placeholders only.

## Bibliography (APA-like)

### Standards & Official Guides
- Teychenné, D. C., Franklin, R. E., & Erntroy, H. C. (1997). *Design of normal concrete mixes* (2nd ed., BRE Report BR 331; amended by B. K. Marsh). Building Research Establishment / IHS.
- CEN. (2021). *EN 206: Concrete — Specification, performance, production and conformity* (Table F.1, informative). European Committee for Standardization.
- BSI. (2023). *BS 8500-1: Concrete — Complementary British Standard to BS EN 206*. British Standards Institution.
- Buildings Department, HKSAR. (2013/2020). *Code of Practice for Structural Use of Concrete* (Section 4, Table 4.2 & cement content limits). Government of the HKSAR.
- CEDD / Standing Committee on Concrete Technology, HKSAR. (2010). *Construction Standard CS1: Testing Concrete*. Government of the HKSAR.
- Circular Ecology. (2024). *Inventory of Carbon and Energy (ICE) Database v3.0 / v4.1*. https://circularecology.com/embodied-carbon-footprint-database.html

### Peer-Reviewed Papers (Consensus Source Pack)
- Abd Rahman, M. A. (2023). A review of concrete mix designs. *IJSREM*, 7. https://doi.org/10.55041/ijsrem24800
- Aguru, M. K. (2026). Abrams’ law with slag and fly ash, and the hidden risk in the target-mean rule. *Zenodo*. https://doi.org/10.5281/zenodo.23609343
- Ahmad, S., & Alghamdi, S. A. (2014). A statistical approach to optimizing concrete mixture design. *The Scientific World Journal*, 2014, 1–7. https://doi.org/10.1155/2014/561539
- Amin, J., Acharjee, R., Hossain, M., Tahmid, A., & Chowdhury, S. R. (2022). Factors affecting mix design of concrete. *Malaysian Journal of Civil Engineering*, 34, 19–28. https://doi.org/10.11113/mjce.v34.18311
- Baggio, E. Y., Bagio, T. H., & Tistogondo, J. (2023). Mix design programming for normal concrete using cubic equation. *ASTONJADRO*, 12(1), 77–85. https://doi.org/10.32832/astonjadro.v12i1.7143
- Demissew Gashahun, A. (2022). Comparative analysis of selected concrete mix design methods based on cost-effectiveness. *Advances in Civil Engineering*, 2022, 4240774. https://doi.org/10.1155/2022/4240774
- Diouf, B., Ba, M. D., & Cisse, B. (2026). Mix design and mechanical behaviour of structural concrete in tropical coastal environments. *Open Journal of Civil Engineering*, 16, 577–587. https://doi.org/10.4236/ojce.2026.163029
- Gaonkar, S., & Madhu. (2021). Impact of different water-cement ratios on concrete strength: A review. *World Journal of Advanced Research and Reviews*, 9(1), 319–328. https://doi.org/10.30574/wjarr.2021.9.1.0037
- Janamian, K., & Barroso de Aguiar, J. L. (2023). Concrete mix design. In *CRC Press eBooks* (pp. 225–262). https://doi.org/10.1201/9781003384243-9
- Jephter, B. G. (2024). Comparative evaluation of ACI, BRE-DOE, and IS mix design methods for grade 20 recycled aggregate concrete. *IJMIK*, 5, 116–125.
- Kareem, M. A., Bamigboye, G. O., Olawale, S. O. A., et al. (2025). A response surface approach for determining optimal mix parameters. *Uniosun J. Eng. Environ. Sci.* https://doi.org/10.36108/ujees/9102.10.0130
- Kekanović, M., & Kekanović, E. (2020). A new procedure of concrete mixture designing. *Tehnički vjesnik*, 27, 597–603. https://doi.org/10.17559/tv-20180220101520
- Kilani, A. J., Rasheed, A., & Ikotun, B. D. (2026). Evaluating the compressive strength of concrete at different water-cement ratios. *J. Building Materials and Structures*, 13(1), 53–58. https://doi.org/10.34118/jbms.v13i1.4569
- Mac-Eteli, H. D. (2026). Modelling the effect of water–binder ratio on target strength and volumetric conversion factor. *IJSR Archive*, 18(1), 350–359. https://doi.org/10.30574/ijsra.2026.18.1.0056
- Ramdani, Y. (2024). The effect of different mix designs and maximum aggregate size on compressive strength. *International Journal of GEOMATE*, 27(118). https://doi.org/10.21660/2024.118.4397
- Sinha, D. A. (2011/2014). Compressive strength of concrete using different mix design methods. *Indian Journal of Applied Research*, 4, 216–217. https://doi.org/10.15373/2249555x/july2014/66
- Ukala, D. C. (2019). Effects of combined aggregate gradation on compression strength and workability. *JASEM*, 23(5), 851–856. https://doi.org/10.4314/jasem.v23i5.13

### Microstructure & Visual Simulation Inspiration
- Bentz, D. P. (1997/2000). *CEMHYD3D: A three-dimensional cement hydration and microstructure development modelling package* (NISTIR 6485). National Institute of Standards and Technology.
- van Breugel, K. (1995). Numerical simulation of hydration and microstructural development in hardening cement-based materials (*HYMOSTRUC*). *Heron* / TU Delft.

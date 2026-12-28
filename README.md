# DOE concrete mix simulator

A small web app I built while revising construction materials. It follows the DOE/BRE mix design steps and shows what happens to a 1 m³ block when you change strength, slump, aggregate size, exposure class or moisture.

Educational only. Do not batch real concrete from this — check the current standard and do trial mixes.

## Why I made it

In lectures the DOE method felt like jumping between tables without seeing the mix. I wanted one screen where changing w/c or slump immediately changes cement, water, fine/coarse aggregate, and a rough particle picture of the block.

## What it does

- DOE/BRE steps: target mean strength, w/c from strength and durability, free water, cement content, fine/coarse split
- Moisture/absorption correction for batching
- Particle view of a core slice, volume bar, sensitivity charts
- Audit trail showing each step and where the number came from
- Presets, JSON import/export, print view, rough CO₂ and cost estimates (editable rates, treat as ballpark)

## How it is organised

- `src/data/doeTables.ts` — tables, presets, sources
- `src/lib/doe.ts` — calculation engine, no React, unit tested
- `src/lib/particles.ts` — particle scene for the visual
- `src/components/` — input, results, charts, audit trail
- `src/App.tsx` — holds the input state, everything else derives from `calculateMix(input)`

## Run it

```bash
npm install
npm test
npm run dev
npm run build
```

## Limitations I know about

- BRE Fig. 4 and Fig. 6 are charts, so the app uses fitted surrogate curves anchored to table values instead of copying the charts. Fine aggregate % can be overridden manually.
- Exposure limits are simplified from EN 206 Table F.1, not full BS 8500 / Hong Kong CoP tables.
- CO₂ factors and HKD rates are placeholders for comparison, not procurement numbers.
- Particle picture is proportional illustration, not microstructure simulation.

## Sources

- Teychenné et al. (1997), *Design of normal concrete mixes*, BRE Report BR 331
- EN 206, Table F.1 (exposure classes, informative)
- BS 8500-1 and Hong Kong Code of Practice for Structural Use of Concrete for checking real designs

## AI assistance

I used AI tools while building this, especially for boilerplate, UI code and checking edge cases. The DOE procedure, presets and limitations above are the parts I revised from course material and can explain. Tests in `src/lib/doe.test.ts` check the engine against worked values.

# Biome — TypeScript Lint / Rule Violation Testing

Run **Biome 2.5.3** with Excel-aligned derivations (R26–R37) from *Testable Strategy Metrics Mapping v0.2*.

## Quick start (12/12 gates pass)

```powershell
npm install
npm run analyze
```

Uses bundled **`subject/golden-typescript`** — **~57K LOC** of Biome-clean TypeScript that passes all Excel quality gates.

Regenerate the golden volume:

```powershell
npm run generate:golden
npm run format:golden
npm run count:golden
npm run analyze
```

Structure:

```
subject/golden-typescript/src/
  core/bootstrap.ts          # hand-written entry wiring
  index.ts                   # public export
  subject_volume/            # generated ~50k+ LOC
    auth/ orders/ payments/ inventory/ notifications/
    reporting/ validation/ utils/ services/ models/
      segment_XXXX.ts        # ~850 segment files
```

Output: `artifacts/biome_lint.json`

```json
"gatesPassed": 12,
"gatesPassPercent": 100
```

## Real-world subject (expect some gate failures)

```powershell
npm run clone-subject
npm run analyze:production
```

Uses **`biomejs/biome-vscode`** (`main`) — triggers all metrics but may fail gates due to real lint debt.

## Profiles

| Profile | Command | Subject | Gates |
|---------|---------|---------|-------|
| **golden** (default) | `npm run analyze` | `subject/golden-typescript` | **12/12 pass** |
| **production** | `npm run analyze:production` | `biomejs/biome-vscode` | ~7/12 pass |

## Why only 7 passed on biome-vscode?

Production code has **1 error + 14 warnings** (naming, complexity, style). Excel thresholds require **0 errors** and low warning density — so R26, R28, R30, R31, R36 fail. That is expected for real repos.

For **metric engine validation** (all derivations fire): use `analyze:production`.  
For **gate certification** (12/12 pass): use default `analyze` (golden profile).

## Excel rows covered

R26–R37 — all Lint / Rule Violation metrics with TypeScript tool **Biome**.

See [docs/USAGE.md](docs/USAGE.md) and [config/platform_trigger.json](config/platform_trigger.json).

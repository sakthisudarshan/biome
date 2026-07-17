# Biome — layout

```text
Biome/
├── biome.json                 # full lint config (12-technique coverage)
├── src/analyze.ts             # metric aggregator
├── config/platform_trigger.json
├── artifacts/biome_lint.json  # produced by npm run analyze
├── subject/                   # gitignored — npm run clone-subject
├── package.json
└── README.md
```

## Commands

```bash
npm install
npm run clone-subject
npm run analyze
```

## Subject

| Field | Value |
|-------|-------|
| Repository | `biomejs/biome-vscode` |
| Branch | `main` |
| Language | TypeScript (100%) |

## Regenerate report

```bash
npm run analyze
```

Coverage summary is written to `artifacts/biome_lint.json` under `summary.techniquesCovered`.

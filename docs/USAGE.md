# Biome — Usage

## Prerequisites

- Node.js 20+
- Git

## Setup

```powershell
cd Biome
npm install
npm run clone-subject
```

This clones `biomejs/biome-vscode` (branch `main`) into `subject/biomejs-biome-vscode`.

## Run full technique analysis

```powershell
npm run analyze
```

Produces `artifacts/biome_lint.json` with all 12 techniques, Biome diagnostics, and coverage summary.

## Manual Biome commands

JSON lint report:

```powershell
npm run lint-subject
```

CI gate (non-zero exit on violations):

```powershell
npm run ci-subject
```

## Configuration (`biome.json`)

The bundled config enables:

- **Unused variables/imports** — `noUnusedVariables`, `noUnusedImports`
- **Naming** — `useNamingConvention`
- **Style** — `noInferrableTypes`, `useConst`, `useTemplate`
- **Complexity** — `noExcessiveCognitiveComplexity` (max 15)
- **Overrides** — disables `noNodejsModules` and `noUnusedTemplateLiteral` under `src/**` (VS Code extension false positives)

Uses `files.includes` with negated patterns for Biome 2.5 schema compatibility.

## CI/CD integration (reference)

The upstream subject repo runs:

```yaml
- uses: biomejs/setup-biome@v2
- run: biome ci --reporter=github
```

Local equivalent:

```powershell
npm run ci-subject
```

## Custom subject path

```powershell
npm run analyze -- --subject "D:\repos\biome-vscode" --config ".\biome.json"
```

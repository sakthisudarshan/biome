# Biome — TypeScript Lint / Rule Violation Testing

Run **Biome** locally against the official subject repo [`biomejs/biome-vscode`](https://github.com/biomejs/biome-vscode) (branch **`main`**) to validate all **12** Lint / Rule Violation techniques and classification metrics.

## Quick start

```powershell
cd Biome
npm install
npm run clone-subject
npm run analyze
```

Output: `artifacts/biome_lint.json`

## Custom paths

```powershell
npm run analyze -- --subject "C:\path\to\biome-vscode" --output ".\artifacts\biome_lint.json"
```

## Subject scope

By default analyzes:

- `src/**/*.ts`
- `.github/**/*.ts`

Fixtures under `test/fixtures/**` are excluded via `biome.json`.

## Techniques covered (12/12)

| Technique | Metric |
|-----------|--------|
| Rule Detection Test | Violation Density per KLOC |
| Unused Variable Detection | Resource Waste Identification |
| Naming Convention Validation | Semantic Consistency Score |
| Code Style Rule Validation | Syntactic Uniformity Score |
| Complexity Rule Detection | Structural Threshold Monitoring |
| Rule Severity Classification | Impact Prioritization |
| Multiple Violations Detection | Aggregated Risk Assessment |
| False Positive Prevention | Accuracy Tuning |
| Custom Rule Validation | Project-Specific Enforcement |
| Configuration File Handling | Environment Standardization |
| CI/CD Integration Validation | Automated Gatekeeping |
| Violation Reporting Validation | Quality Audit Trail |

See [docs/USAGE.md](docs/USAGE.md) for CI commands and config details.

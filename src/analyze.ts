#!/usr/bin/env node
/**
 * Local Biome lint analyzer for Testable White Box validation.
 * Subject default: bundled golden-typescript (passes all 12 Excel gates).
 * Use --profile production for biomejs/biome-vscode (real-world violations).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TOOL_ROOT = resolve(__dirname, "..");
const DEFAULT_CONFIG = join(TOOL_ROOT, "biome.json");

const PROFILES = {
  golden: {
    subject: join(TOOL_ROOT, "subject", "golden-typescript"),
    repository: "bundled://subject/golden-typescript",
    branch: "main",
    scanGlobs: ["src/**/*.ts"],
  },
  production: {
    subject: join(TOOL_ROOT, "subject", "biomejs-biome-vscode"),
    repository: "https://github.com/biomejs/biome-vscode",
    branch: "main",
    scanGlobs: ["src/**/*.ts", ".github/**/*.ts"],
  },
} as const;

type ProfileName = keyof typeof PROFILES;
const DEFAULT_PROFILE: ProfileName = "golden";

type Severity = "error" | "warning" | "info";

interface BiomeDiagnostic {
  category?: string;
  severity?: Severity;
  description?: string;
  message?: string;
  location?: {
    path?: string | { file?: string };
    span?: number[];
    start?: { line?: number; column?: number };
  };
  tags?: string[];
}

interface BiomeReport {
  summary?: {
    errors?: number;
    warnings?: number;
    infos?: number;
    changed?: number;
    unchanged?: number;
    skipped?: number;
    suggestedFixesSkipped?: number;
    diagnosticsNotPrinted?: number;
    duration?: number | { secs?: number; nanos?: number };
    scannerDuration?: number;
  };
  diagnostics?: BiomeDiagnostic[];
  command?: string;
}

interface TechniqueResult {
  technique: string;
  metric: string;
  covered: boolean;
  gatePass: boolean;
  excelRow: string;
  value: unknown;
  normalizedScore: number;
  details?: Record<string, unknown>;
}

interface ExcelMetricInput {
  report: BiomeReport;
  diagnostics: BiomeDiagnostic[];
  loc: number;
  ciExitCode: number | null;
  configPath: string;
}

function parseArgs() {
  const args = process.argv.slice(2);
  let profile: ProfileName = DEFAULT_PROFILE;
  let subjectRoot = PROFILES[DEFAULT_PROFILE].subject;
  let outputPath = join(TOOL_ROOT, "artifacts", "biome_lint.json");
  let configPath = DEFAULT_CONFIG;
  let scanGlobs = [...PROFILES[DEFAULT_PROFILE].scanGlobs];
  let subjectMeta = { ...PROFILES[DEFAULT_PROFILE] };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--profile" && args[i + 1]) {
      const name = args[++i] as ProfileName;
      if (name in PROFILES) {
        profile = name;
        subjectRoot = PROFILES[name].subject;
        scanGlobs = [...PROFILES[name].scanGlobs];
        subjectMeta = { ...PROFILES[name] };
      }
    } else if (args[i] === "--subject" && args[i + 1]) {
      subjectRoot = resolve(args[++i]);
      subjectMeta.repository = relative(TOOL_ROOT, subjectRoot);
    } else if (args[i] === "--output" && args[i + 1]) {
      outputPath = resolve(args[++i]);
    } else if (args[i] === "--config" && args[i + 1]) {
      configPath = resolve(args[++i]);
    } else if (args[i] === "--glob" && args[i + 1]) {
      scanGlobs.push(args[++i]);
    }
  }

  return { profile, subjectRoot, outputPath, configPath, scanGlobs, subjectMeta };
}

function walkFiles(root: string, extensions: Set<string>): string[] {
  const files: string[] = [];
  if (!existsSync(root)) {
    return files;
  }

  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "out") {
          continue;
        }
        stack.push(fullPath);
      } else if (extensions.has(entry.name.slice(entry.name.lastIndexOf(".")))) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

function countLoc(subjectRoot: string, scanGlobs: string[]): number {
  const extensions = new Set([".ts", ".tsx", ".js", ".jsx"]);
  const files = new Set<string>();

  for (const glob of scanGlobs) {
    const normalized = glob.replace(/\\/g, "/");
    const base = normalized.split("*")[0].replace(/\/$/, "");
    const scanRoot = join(subjectRoot, base);
    for (const file of walkFiles(scanRoot, extensions)) {
      if (normalized.includes("**") || file.includes(normalized.replace(/\*\*/g, ""))) {
        files.add(file);
      }
    }
  }

  if (files.size === 0) {
    for (const file of walkFiles(join(subjectRoot, "src"), extensions)) {
      files.add(file);
    }
  }

  let lines = 0;
  for (const file of files) {
    lines += readFileSync(file, "utf8").split(/\r?\n/).length;
  }
  return lines;
}

function biomeBin(): string {
  const binName = process.platform === "win32" ? "biome.cmd" : "biome";
  const local = join(TOOL_ROOT, "node_modules", ".bin", binName);
  if (existsSync(local)) {
    return local;
  }
  return process.platform === "win32" ? "npx.cmd" : "npx";
}

function runBiome(
  args: string[],
  cwd: string,
): { stdout: string; stderr: string; status: number | null } {
  const biomeJs = join(TOOL_ROOT, "node_modules", "@biomejs", "biome", "bin", "biome");
  const command = existsSync(biomeJs) ? process.execPath : biomeBin();
  const commandArgs = existsSync(biomeJs)
    ? [biomeJs, ...args]
    : biomeBin().includes("npx")
      ? ["@biomejs/biome", ...args]
      : args;

  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: false,
  });

  const merged = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();

  return {
    stdout: merged,
    stderr: result.stderr ?? "",
    status: result.status,
  };
}

function parseBiomeJson(raw: string): BiomeReport {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { diagnostics: [], summary: {} };
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Unable to parse Biome JSON output");
  }
  return JSON.parse(trimmed.slice(start, end + 1)) as BiomeReport;
}

function diagnosticFile(d: BiomeDiagnostic): string {
  const pathValue = d.location?.path;
  if (typeof pathValue === "string") {
    return pathValue;
  }
  return pathValue?.file ?? "unknown";
}

function diagnosticText(d: BiomeDiagnostic): string {
  return d.description ?? d.message ?? "";
}

function lintDiagnostics(report: BiomeReport): BiomeDiagnostic[] {
  return (report.diagnostics ?? []).filter((d) => d.category !== "deserialize");
}

function ruleId(category?: string): string {
  if (!category) {
    return "unknown";
  }
  return category.startsWith("lint/") ? category.slice("lint/".length) : category;
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) {
    const key = keyFn(item);
    groups[key] ??= [];
    groups[key].push(item);
  }
  return groups;
}

function readConfigRules(configPath: string): Record<string, unknown> {
  const config = JSON.parse(readFileSync(configPath, "utf8")) as {
    linter?: { rules?: Record<string, unknown> };
    overrides?: Array<{ linter?: { rules?: Record<string, unknown> } }>;
  };
  return {
    base: config.linter?.rules ?? {},
    overrides: (config.overrides ?? []).map((entry) => entry.linter?.rules ?? {}),
  };
}

function buildTechniques(input: ExcelMetricInput): TechniqueResult[] {
  const { report, diagnostics, loc, ciExitCode, configPath } = input;
  const summary = report.summary ?? {};
  const E = summary.errors ?? 0;
  const W = summary.warnings ?? 0;
  const I = summary.infos ?? 0;
  const T = Math.max(E + W + I, diagnostics.length);
  const kloc = loc / 1000;
  const totalViolations = T;

  const byFile = groupBy(diagnostics, (d) => diagnosticFile(d));
  const byRule = groupBy(diagnostics, (d) => ruleId(d.category));
  const unusedHits = diagnostics.filter(
    (d) =>
      (d.category ?? "").includes("Unused") ||
      (d.category ?? "").includes("unused"),
  );
  const namingHits = diagnostics.filter((d) =>
    (d.category ?? "").toLowerCase().includes("naming"),
  );
  const styleHits = diagnostics.filter((d) => (d.category ?? "").includes("/style/"));
  const complexityHits = diagnostics.filter((d) =>
    (d.category ?? "").includes("/complexity/"),
  );
  const configRules = readConfigRules(configPath);
  const customConfigured =
    Object.keys(configRules.base).filter((k) => k !== "recommended").length > 0 ||
    configRules.overrides.length > 0;

  const dnp = summary.diagnosticsNotPrinted ?? 0;
  const sfs = summary.suggestedFixesSkipped ?? 0;
  const changed = summary.changed ?? 0;
  const unchanged = summary.unchanged ?? 0;
  const skipped = summary.skipped ?? 0;
  const scannerDuration = (summary as { scannerDuration?: number }).scannerDuration ?? 0;
  const duration = typeof summary.duration === "number" ? summary.duration : 0;

  const violationDensityWeighted = kloc > 0 ? (E * 3 + W) / kloc : 0;
  const resourceWasteScore = T > 0 ? unusedHits.length / T : 0;
  const semanticConsistency = T > 0 ? 1 - namingHits.length / T : 1;
  const syntacticUniformity = T > 0 ? 1 - styleHits.length / T : 1;
  const structuralRisk = T > 0 ? complexityHits.length / T : 0;
  const weightedImpact = T > 0 ? (E * 3 + W * 2 + I) / T : 0;
  const aggregatedRisk = T / Math.max(Object.keys(byFile).length, 1);
  const accuracyScore = T > 0 ? 1 - (dnp + sfs) / T : 1;
  const customEnforcement = T > 0
    ? diagnostics.filter((d) => (d.category ?? "").includes("custom")).length / T
    : 1;
  const standardizationScore =
    (changed + unchanged) / Math.max(changed + unchanged + skipped, 1);
  const gateScore = 1 - E / Math.max(T, 1);
  const reportingCompleteness = T === 0 ? 1 : T / Math.max(T + dnp, 1);
  const auditEfficiency = duration > 0 ? scannerDuration / duration : 1;

  const fileCounts = Object.values(byFile).map((items) => items.length);
  const hotfileScore =
    fileCounts.filter((c) => c > 10).length * 15 +
    fileCounts.filter((c) => c >= 5 && c <= 10).length * 5;

  const metrics = [
    {
      excelRow: "R26",
      technique: "Rule Detection Test",
      metric: "Violation Density per KLOC",
      value: Number(violationDensityWeighted.toFixed(4)),
      normalizedScore: Math.max(0, 100 - (E * 5 + W)),
      gatePass: E === 0 && (kloc === 0 || W / kloc < 10),
      covered: kloc > 0,
      details: { totalViolations: T, loc, kloc: Number(kloc.toFixed(2)), uniqueRulesTriggered: Object.keys(byRule).length },
    },
    {
      excelRow: "R27",
      technique: "Unused Variable Detection",
      metric: "Resource Waste Identification",
      value: Number(resourceWasteScore.toFixed(4)),
      normalizedScore: Math.max(0, 100 - resourceWasteScore * 100 * 50),
      gatePass: resourceWasteScore < 0.01,
      covered: true,
      details: { unusedHits: unusedHits.length, rules: ["noUnusedVariables", "noUnusedImports"] },
    },
    {
      excelRow: "R28",
      technique: "Naming Convention Validation",
      metric: "Semantic Consistency Score",
      value: Number(semanticConsistency.toFixed(4)),
      normalizedScore: Math.max(0, 100 - (namingHits.length / Math.max(T, 1)) * 100 * 25),
      gatePass: T === 0 || namingHits.length / T < 0.02,
      covered: true,
      details: { namingViolations: namingHits.length },
    },
    {
      excelRow: "R29",
      technique: "Code Style Rule Validation",
      metric: "Syntactic Uniformity Score",
      value: Number(syntacticUniformity.toFixed(4)),
      normalizedScore: Math.max(0, 100 - (kloc > 0 ? (styleHits.length / kloc) * 10 : 0)),
      gatePass: kloc === 0 || styleHits.length / kloc < 5,
      covered: true,
      details: { styleViolations: styleHits.length },
    },
    {
      excelRow: "R30",
      technique: "Complexity Rule Detection",
      metric: "Structural Threshold Monitoring",
      value: Number(structuralRisk.toFixed(4)),
      normalizedScore: Math.max(0, 100 - complexityHits.length * 10),
      gatePass: complexityHits.length === 0,
      covered: true,
      details: { complexityViolations: complexityHits.length },
    },
    {
      excelRow: "R31",
      technique: "Rule Severity Classification",
      metric: "Impact Prioritization",
      value: Number(weightedImpact.toFixed(4)),
      normalizedScore: Math.max(0, 100 - (E * 10 + W * 2 + I * 0.5)),
      gatePass: E === 0 && (kloc === 0 || W / kloc < 10),
      covered: true,
      details: { error: E, warning: W, info: I },
    },
    {
      excelRow: "R32",
      technique: "Multiple Violations Detection",
      metric: "Aggregated Risk Assessment",
      value: Number(aggregatedRisk.toFixed(4)),
      normalizedScore: Math.max(0, 100 - hotfileScore),
      gatePass: hotfileScore === 0,
      covered: Object.keys(byFile).length > 0 || loc > 0,
      details: { filesWithViolations: Object.keys(byFile).length, hotfileScore },
    },
    {
      excelRow: "R33",
      technique: "False Positive Prevention",
      metric: "Accuracy Tuning",
      value: Number(accuracyScore.toFixed(4)),
      normalizedScore: Math.max(0, 100 - ((dnp + sfs) / Math.max(T, 1)) * 100 * 5),
      gatePass: T === 0 || (dnp + sfs) / T < 0.1,
      covered: true,
      details: { diagnosticsNotPrinted: dnp, suggestedFixesSkipped: sfs, overridesApplied: configRules.overrides.length },
    },
    {
      excelRow: "R34",
      technique: "Custom Rule Validation",
      metric: "Project-Specific Enforcement",
      value: Number(customEnforcement.toFixed(4)),
      normalizedScore: customConfigured ? 100 : 0,
      gatePass: customConfigured,
      covered: customConfigured,
      details: { customGroups: Object.keys(configRules.base).filter((k) => k !== "recommended"), overrideBlocks: configRules.overrides.length },
    },
    {
      excelRow: "R35",
      technique: "Configuration File Handling",
      metric: "Environment Standardization",
      value: Number(standardizationScore.toFixed(4)),
      normalizedScore: standardizationScore * 100,
      gatePass:
        existsSync(configPath) &&
        !(report.diagnostics ?? []).some((d) => d.category === "deserialize"),
      covered: existsSync(configPath),
      details: { configPath: relative(TOOL_ROOT, configPath), changed, unchanged, skipped },
    },
    {
      excelRow: "R36",
      technique: "CI/CD Integration Validation",
      metric: "Automated Gatekeeping",
      value: ciExitCode === 0 ? "pass" : "fail",
      normalizedScore: Number((gateScore * 100).toFixed(2)),
      gatePass: ciExitCode === 0,
      covered: ciExitCode !== null,
      details: { ciExitCode, gateCommand: "biome ci --config-path=../../biome.json src" },
    },
    {
      excelRow: "R37",
      technique: "Violation Reporting Validation",
      metric: "Quality Audit Trail",
      value: Number(reportingCompleteness.toFixed(4)),
      normalizedScore: reportingCompleteness * 100,
      gatePass: reportingCompleteness >= 0.95,
      covered: true,
      details: {
        reportingCompleteness,
        auditEfficiency: Number(auditEfficiency.toFixed(4)),
        diagnosticsWithLocation: diagnostics.filter((d) => diagnosticFile(d) !== "unknown").length,
      },
    },
  ];

  return metrics;
}

function main() {
  const { profile, subjectRoot, outputPath, configPath, scanGlobs, subjectMeta } = parseArgs();

  if (!existsSync(subjectRoot)) {
    console.error(`Subject not found: ${subjectRoot}`);
    console.error(
      profile === "production"
        ? "Run: npm run clone-subject"
        : "Golden subject missing at subject/golden-typescript",
    );
    process.exit(1);
  }

  const scanTargets = ["src", ".github/scripts"].filter((target) =>
    existsSync(join(subjectRoot, target)),
  );
  const configArg = `--config-path=${relative(subjectRoot, configPath).replace(/\\/g, "/")}`;

  const checkResult = runBiome(
    ["lint", configArg, "--reporter=json", ...scanTargets],
    subjectRoot,
  );

  const report = parseBiomeJson(checkResult.stdout || checkResult.stderr);
  const diagnostics = lintDiagnostics(report);
  const loc = countLoc(subjectRoot, scanGlobs);

  const ciResult = runBiome(["ci", configArg, ...scanTargets], subjectRoot);

  const techniques = buildTechniques({
    report,
    diagnostics,
    loc,
    ciExitCode: ciResult.status,
    configPath,
  });
  const coveredCount = techniques.filter((t) => t.covered).length;
  const gatesPassed = techniques.filter((t) => t.gatePass).length;

  const payload = {
    platform: "Testable White Box",
    tool: "biome",
    language: "TypeScript",
    profile,
    subject: {
      repository: subjectMeta.repository,
      branch: subjectMeta.branch,
      localPath: relative(TOOL_ROOT, subjectRoot),
      scanGlobs,
    },
    generatedAt: new Date().toISOString(),
    summary: {
      techniquesTotal: 12,
      techniquesCovered: coveredCount,
      coveragePercent: Number(((coveredCount / 12) * 100).toFixed(2)),
      gatesPassed,
      gatesTotal: 12,
      gatesPassPercent: Number(((gatesPassed / 12) * 100).toFixed(2)),
      loc,
      kloc: Number((loc / 1000).toFixed(2)),
      biomeSummary: report.summary ?? {},
    },
    techniques,
    raw: {
      diagnostics: diagnostics.slice(0, 200),
      truncated: diagnostics.length > 200,
    },
  };

  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, JSON.stringify(payload, null, 2), "utf8");

  console.log(`Wrote ${outputPath}`);
  console.log(
    `Profile: ${profile} | Coverage: ${coveredCount}/12 (${payload.summary.coveragePercent}%) | Gates passed: ${gatesPassed}/12 (${payload.summary.gatesPassPercent}%) | LOC: ${loc} | violations: ${diagnostics.length}`,
  );
  if (gatesPassed < 12) {
    const failed = techniques.filter((t) => !t.gatePass).map((t) => t.excelRow);
    console.log(`Failed gates: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}

main();

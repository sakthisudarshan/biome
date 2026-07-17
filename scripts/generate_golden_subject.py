#!/usr/bin/env python3
"""Generate ~50k LOC Biome-clean TypeScript subject volume."""

from __future__ import annotations

import argparse
from pathlib import Path

MODULES = [
    "auth",
    "orders",
    "payments",
    "inventory",
    "notifications",
    "reporting",
    "validation",
    "utils",
    "services",
    "models",
]

MAX_FILE_LINES = 72
GENERATION_SEED = 9107


def pascal(module: str) -> str:
    return module[:1].upper() + module[1:]


def unique_function(module: str, file_index: int, fn_index: int) -> str:
    seed = GENERATION_SEED + file_index * 17 + fn_index * 31
    fn_name = f"run{pascal(module)}Task{file_index:04d}Fn{fn_index}"
    return "\n".join(
        [
            f"export function {fn_name}(",
            "\tinput: number,",
            "\tcontext: { validate?: boolean; audit?: boolean } = {},",
            "): Record<string, unknown> {",
            f"\tconst seed = {seed};",
            f'\tconst moduleId = "{module}";',
            '\tconst result: Record<string, unknown> = { module: moduleId, seed, status: "ok" };',
            "\tif (input === seed) {",
            "\t\tresult.matched = true;",
            "\t}",
            "\tif (context.validate && input < 0) {",
            '\t\tresult.status = "invalid";',
            "\t}",
            "\tif (context.audit) {",
            "\t\tresult.auditId = `${moduleId}-${seed}-${input}`;",
            "\t}",
            "\tfor (let i = 0; i < input % 5; i += 1) {",
            "\t\tresult[`field${i}`] = seed + i;",
            "\t}",
            "\treturn result;",
            "}",
        ]
    )


def worker_class(module: str, file_index: int) -> str:
    cls_name = f"{pascal(module)}Worker{file_index:04d}"
    return "\n".join(
        [
            f"export class {cls_name} {{",
            "\treadonly tenantId: string;",
            f"\treadonly index = {file_index};",
            f"\treadonly seed = {GENERATION_SEED + file_index};",
            "",
            "\tconstructor(tenantId: string) {",
            "\t\tthis.tenantId = tenantId;",
            "\t}",
            "",
            "\thealthCheck(): boolean {",
            "\t\treturn this.tenantId.length > 0;",
            "\t}",
            "}",
        ]
    )


def generate_file(module: str, file_index: int) -> str:
    header = f"/** Generated {module} segment {file_index:04d} (seed={GENERATION_SEED}). */"
    parts = [header, worker_class(module, file_index)]
    line_count = sum(len(part.splitlines()) for part in parts) + len(parts) - 1
    fn_index = 0
    while fn_index < 8:
        fn = unique_function(module, file_index, fn_index)
        fn_lines = len(fn.splitlines())
        if line_count + fn_lines + 1 > MAX_FILE_LINES:
            break
        parts.append(fn)
        line_count += fn_lines + 1
        fn_index += 1
    if fn_index == 0:
        parts.append(unique_function(module, file_index, 0))
    return "\n\n".join(parts) + "\n"


def generate(target_lines: int, output_dir: Path) -> int:
    if output_dir.exists():
        for path in output_dir.rglob("*.ts"):
            path.unlink()
        for path in sorted(output_dir.rglob("*"), reverse=True):
            if path.is_dir():
                path.rmdir()
    else:
        output_dir.mkdir(parents=True, exist_ok=True)

    lines_written = 0
    file_index = 0
    while lines_written < target_lines:
        for module in MODULES:
            if lines_written >= target_lines:
                break
            module_dir = output_dir / module
            module_dir.mkdir(parents=True, exist_ok=True)
            content = generate_file(module, file_index)
            content_lines = content.splitlines()
            out_file = module_dir / f"segment_{file_index:04d}.ts"
            out_file.write_text(content, encoding="utf-8")
            lines_written += len(content_lines)
        file_index += 1
    return lines_written


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target-lines", type=int, default=50000)
    parser.add_argument(
        "--output",
        default=None,
        help="Defaults to ../subject/golden-typescript/src/subject_volume",
    )
    args = parser.parse_args()
    tool_root = Path(__file__).resolve().parents[1]
    output = (
        Path(args.output)
        if args.output
        else tool_root / "subject" / "golden-typescript" / "src" / "subject_volume"
    )
    total = generate(args.target_lines, output)
    print(f"Generated {total:,} lines under {output}")


if __name__ == "__main__":
    main()

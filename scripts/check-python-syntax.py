from __future__ import annotations

import ast
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
TARGETS = (
    ROOT / "services" / "api" / "app",
    ROOT / "services" / "scraper" / "app",
    ROOT / "services" / "ai" / "app",
)


def main() -> int:
    errors: list[str] = []
    checked = 0

    for target in TARGETS:
        if not target.exists():
            errors.append(f"{target.relative_to(ROOT)}: directory does not exist")
            continue

        for path in sorted(target.rglob("*.py")):
            checked += 1
            try:
                ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            except SyntaxError as error:
                location = f"{path.relative_to(ROOT)}:{error.lineno}:{error.offset}"
                errors.append(f"{location}: {error.msg}")

    if errors:
        print("Python syntax errors:", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(f"Python syntax OK ({checked} file(s) checked).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

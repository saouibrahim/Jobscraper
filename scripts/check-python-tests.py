from __future__ import annotations

from pathlib import Path
import importlib.util
import sys
import unittest


ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    sys.path.insert(0, str(ROOT / "services" / "api"))
    sys.path.insert(0, str(ROOT / "services" / "scraper" / "app"))

    suite = unittest.TestSuite()
    skipped_modules = []
    for target in (ROOT / "services" / "api" / "tests", ROOT / "services" / "scraper" / "tests"):
        if target.exists():
            for path in sorted(target.glob("test_*.py")):
                try:
                    suite.addTests(unittest.defaultTestLoader.loadTestsFromModule(_module_from_path(path)))
                except (ImportError, ModuleNotFoundError) as error:
                    skipped_modules.append((path, getattr(error, "name", None) or str(error)))

    result = unittest.TextTestRunner(verbosity=2).run(suite)
    for path, missing in skipped_modules:
        print(f"Skipped {path.relative_to(ROOT)} because service dependency '{missing}' is unavailable or the wrong version.")
    return 0 if result.wasSuccessful() else 1


def _module_from_path(path: Path):
    module_name = f"jobscraper_tests_{path.parent.parent.name}_{path.stem}"
    spec = importlib.util.spec_from_file_location(module_name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load tests from {path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    return module


if __name__ == "__main__":
    raise SystemExit(main())

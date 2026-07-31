"""Render .do/app.yaml with real env values for `doctl apps create/update --spec`.

Reads the committed spec (secret placeholders) and the local, gitignored
railway_envs.txt, then writes a rendered spec to the output path given as the
first argument. The output must stay outside the repository (for example the
session scratchpad) - it contains real secrets.

Usage:
    python scripts/render-do-app-spec.py <output.yaml> [--set KEY=VALUE ...]

--set overrides win over railway_envs.txt and cover values that do not exist
there yet (REDIS_URL for the new Valkey cluster, the rotated OPENAI_API_KEY).
Exits non-zero if any CHANGE_ME placeholder remains unresolved, and prints the
per-service vars from railway_envs.txt that the spec does not carry so every
variable is either mapped, overridden, or knowingly dropped.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SPEC_PATH = REPO_ROOT / ".do" / "app.yaml"
ENVS_PATH = REPO_ROOT / "railway_envs.txt"

SECTION_TO_COMPONENT = {
    "api service envs": "api",
    "ai service envs": "ai",
    "scraper service envs": "scraper",
    "web service envs": None,  # web deploys on Vercel, not in this spec
}

# Vars present in railway_envs.txt that the DO spec intentionally drops.
KNOWN_OBSOLETE = {
    "api": {
        "CLERK_SECRET_KEY",  # FastAPI validates JWTs via JWKS only
        "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",  # frontend var, lives on Vercel
    },
    "ai": set(),
    "scraper": set(),
}


def parse_railway_envs() -> dict[str, dict[str, str]]:
    sections: dict[str, dict[str, str]] = {"api": {}, "ai": {}, "scraper": {}}
    current: str | None = None
    for raw in ENVS_PATH.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line.startswith("#"):
            current = SECTION_TO_COMPONENT.get(line.lstrip("#").strip(), current)
            continue
        if not line or "=" not in line or current is None:
            continue
        key, _, value = line.partition("=")
        value = value.strip()
        if value.startswith('"'):
            # Railway exports wrap values in double quotes; some lines carry a
            # stray trailing \" artifact - drop wrapper quotes and backslashes.
            value = value.strip('"').rstrip("\\")
        sections[current][key.strip()] = value
    return sections


def yaml_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    out_path = Path(sys.argv[1])
    if REPO_ROOT in out_path.resolve().parents:
        print(f"refusing to write secrets inside the repository: {out_path}")
        return 2

    overrides: dict[str, str] = {}
    args = sys.argv[2:]
    while args:
        if args[0] == "--set" and len(args) >= 2:
            key, _, value = args[1].partition("=")
            overrides[key] = value
            args = args[2:]
        else:
            print(f"unknown argument: {args[0]}")
            return 2

    envs = parse_railway_envs()
    spec_lines = SPEC_PATH.read_text(encoding="utf-8").splitlines()

    component: str | None = None
    pending_key: str | None = None
    seen_keys: dict[str, set[str]] = {"api": set(), "ai": set(), "scraper": set()}
    unresolved: list[str] = []
    rendered: list[str] = []

    for line in spec_lines:
        component_match = re.match(r"^  - name: (api|scraper|ai)$", line)
        if component_match:
            component = component_match.group(1)
        key_match = re.match(r"^\s+- key: (\S+)$", line)
        if key_match:
            pending_key = key_match.group(1)
            if component:
                seen_keys[component].add(pending_key)
        value_match = re.match(r"^(\s+value: )\"(CHANGE_ME[^\"]*)\"$", line)
        if value_match and pending_key and component:
            replacement = overrides.get(pending_key, envs[component].get(pending_key))
            if replacement is None:
                unresolved.append(f"{component}.{pending_key}")
            else:
                line = f'{value_match.group(1)}"{yaml_escape(replacement)}"'
        rendered.append(line)

    out_path.write_text("\n".join(rendered) + "\n", encoding="utf-8")

    for svc, available in envs.items():
        dropped = set(available) - seen_keys[svc] - KNOWN_OBSOLETE[svc]
        for key in sorted(dropped):
            print(f"NOT IN SPEC ({svc}): {key}")

    if unresolved:
        print("\nUnresolved placeholders (pass --set KEY=VALUE):")
        for item in unresolved:
            print(f"  {item}")
        return 1

    print(f"\nRendered spec written to {out_path} - do not commit this file.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

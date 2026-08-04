/**
 * Guards the relevance filter that exists twice.
 *
 * `isRelevantToPreferences` in apps/web/lib/api.ts and `_filter_jobs` in
 * services/scraper/app/jobscraper_scraper/scrapling_runner.py both decide "is
 * this listing relevant". The user only ever sees the stricter of the two, so
 * every divergence renders as a broken scraper: listings are reported found and
 * the table is empty.
 *
 * That has now happened twice.
 *
 *   1. The scraper had role families and the web filter did not, so eight
 *      "Software Engineer" hits for a "developer" search were all discarded.
 *   2. The scraper folded accents (NFKD, drop combining marks) and the web
 *      filter did not, so "Cybersécurité" normalised to the fragments
 *      "cybers curit" and a French-language search matched nothing at all.
 *
 * The real fix is to filter server-side in /v1/jobs and delete the web copy
 * (docs/BACKLOG.md 1.1b). Until then, this check fails when the two drift.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiPath = path.join(root, "apps", "web", "lib", "api.ts");
const runnerPath = path.join(
  root, "services", "scraper", "app", "jobscraper_scraper", "scrapling_runner.py"
);
const api = fs.readFileSync(apiPath, "utf8");
const runner = fs.readFileSync(runnerPath, "utf8");

const failures = [];

/* 1. Accent folding, the divergence that emptied the table. ---------------- */

// Behavioural, not textual: the two implementations are in different languages,
// so assert what the web copy actually does to a word the user really saw.
const normalizeBody = api.match(/function normalizeText\(value: string\): string \{([\s\S]*?)\n\}/);
if (!normalizeBody) {
  failures.push("could not find normalizeText in apps/web/lib/api.ts");
} else {
  // The body is a plain `return value.…;` chain with no TypeScript syntax in
  // it, so it can be evaluated directly rather than mirrored here — a mirrored
  // copy would be a third implementation to keep in sync.
  const normalizeText = new Function("value", normalizeBody[1]);
  const cases = [
    ["Cybersécurité", "cybersecurite"],
    ["Ingénieur", "ingenieur"],
    ["Développeur", "developpeur"],
    ["Réseaux", "reseaux"]
  ];
  for (const [input, expected] of cases) {
    let actual;
    try {
      actual = normalizeText(input);
    } catch (error) {
      failures.push(`normalizeText threw on "${input}": ${error.message}`);
      continue;
    }
    if (actual !== expected) {
      failures.push(
        `normalizeText("${input}") is "${actual}", expected "${expected}" — ` +
        "accents must fold, not split the word into fragments"
      );
    }
  }
}

if (!/unicodedata\.combining/.test(runner) || !/NFKD/.test(runner)) {
  failures.push(
    "scrapling_runner.py no longer folds accents via NFKD + unicodedata.combining; " +
    "the web filter in api.ts still does, so the two have drifted"
  );
}

/* 2. The alias and family tables, synced by hand. -------------------------- */

function tsAliases() {
  const block = api.match(/const roleTokenAliases: Record<string, string> = \{([\s\S]*?)\n\};/);
  if (!block) return null;
  const entries = new Map();
  for (const [, key, value] of block[1].matchAll(/^\s*(\w+):\s*"([^"]+)"/gm)) {
    entries.set(key, value);
  }
  return entries;
}

function pyAliases() {
  const block = runner.match(/^ROLE_TOKEN_ALIASES = \{([\s\S]*?)^\}/m);
  if (!block) return null;
  const entries = new Map();
  for (const [, key, value] of block[1].matchAll(/^\s*"([^"]+)":\s*"([^"]+)"/gm)) {
    entries.set(key, value);
  }
  return entries;
}

const ts = tsAliases();
const py = pyAliases();
if (!ts || !py) {
  failures.push("could not parse the role-token alias tables from both files");
} else {
  // The scraper may know aliases the web copy does not (it carries non-Latin
  // scripts the browser filter has no use for). The web copy inventing a
  // mapping the scraper lacks is the dangerous direction: it makes the browser
  // *stricter* in a way the scraper never predicted.
  for (const [key, value] of ts) {
    if (!py.has(key)) {
      failures.push(`roleTokenAliases has "${key}" but ROLE_TOKEN_ALIASES does not`);
    } else if (py.get(key) !== value) {
      failures.push(
        `alias "${key}" maps to "${value}" in api.ts but "${py.get(key)}" in scrapling_runner.py`
      );
    }
  }
}

function tsFamilies() {
  const block = api.match(/const roleFamilies: readonly \(readonly string\[\]\)\[\] = \[([\s\S]*?)\n\];/);
  if (!block) return null;
  return [...block[1].matchAll(/\[([^\]]+)\]/g)].map(
    ([, body]) => [...body.matchAll(/"([^"]+)"/g)].map(([, token]) => token).sort().join(",")
  ).sort();
}

function pyFamilies() {
  const block = runner.match(/^ROLE_FAMILIES: tuple\[frozenset\[str\], \.\.\.\] = \(([\s\S]*?)^\)/m);
  if (!block) return null;
  return [...block[1].matchAll(/frozenset\(\{([^}]+)\}\)/g)].map(
    ([, body]) => [...body.matchAll(/"([^"]+)"/g)].map(([, token]) => token).sort().join(",")
  ).sort();
}

const tsFam = tsFamilies();
const pyFam = pyFamilies();
if (!tsFam || !pyFam) {
  failures.push("could not parse the role-family tables from both files");
} else if (tsFam.join(" | ") !== pyFam.join(" | ")) {
  failures.push(
    "role families have drifted:\n" +
    `  api.ts            : ${tsFam.join(" | ")}\n` +
    `  scrapling_runner.py: ${pyFam.join(" | ")}`
  );
}

/* ------------------------------------------------------------------------- */

if (failures.length) {
  console.error("relevance parity check FAILED\n");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log("relevance parity check passed (accent folding, aliases, families)");

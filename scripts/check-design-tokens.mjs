/**
 * Guards the one place a colour is written twice.
 *
 * Clerk cannot parse `var(--token)`, so apps/web/lib/design-tokens.ts mirrors a
 * handful of triplets from app/globals.css. This check fails when the two drift.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const cssPath = path.join(root, "apps", "web", "app", "globals.css");
const tokensPath = path.join(root, "apps", "web", "lib", "design-tokens.ts");
const css = fs.readFileSync(cssPath, "utf8");
const tokens = fs.readFileSync(tokensPath, "utf8");

/** design-tokens.ts key -> CSS custom property name */
const MIRRORED = {
  background: "--background",
  card: "--card",
  foreground: "--foreground",
  mutedForeground: "--muted-foreground",
  border: "--border",
  primary: "--primary",
  danger: "--danger"
};

function cssBlock(selector) {
  const match = css.match(new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match) {
    throw new Error(`could not find the ${selector} block in globals.css`);
  }
  return match[1];
}

function cssTriplet(block, property) {
  const match = block.match(new RegExp(`${property}:\\s*([^;]+);`));
  return match ? match[1].trim() : null;
}

function tsBlock(theme) {
  const match = tokens.match(new RegExp(`${theme}:\\s*\\{([\\s\\S]*?)\\n\\s*\\}`));
  if (!match) {
    throw new Error(`could not find the ${theme} palette in design-tokens.ts`);
  }
  return match[1];
}

/** "hsl(223, 86%, 58%)" -> "223 86% 58%" so both sources compare as triplets. */
function tsTriplet(block, key) {
  const match = block.match(new RegExp(`${key}:\\s*"hsl\\(([^)]+)\\)"`));
  return match ? match[1].split(",").map((part) => part.trim()).join(" ") : null;
}

const failures = [];
for (const [theme, selector] of [
  ["light", ":root"],
  ["dark", "\\.dark"]
]) {
  const block = cssBlock(selector);
  const ts = tsBlock(theme);
  for (const [key, property] of Object.entries(MIRRORED)) {
    const fromCss = cssTriplet(block, property);
    const fromTs = tsTriplet(ts, key);
    if (fromCss === null || fromTs === null) {
      failures.push(`${theme}.${key}: missing (${property}=${fromCss}, ts=${fromTs})`);
    } else if (fromCss !== fromTs) {
      failures.push(`${theme}.${key}: globals.css has "${fromCss}", design-tokens.ts has "${fromTs}"`);
    }
  }
}

if (failures.length > 0) {
  console.error("Design token drift between globals.css and design-tokens.ts:");
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Design tokens OK (${Object.keys(MIRRORED).length} mirrored values match in both themes).`
  );
}

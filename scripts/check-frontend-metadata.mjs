import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const warnings = [];

function readJson(relativePath) {
  const absolutePath = path.join(root, relativePath);
  try {
    return JSON.parse(fs.readFileSync(absolutePath, "utf8"));
  } catch (error) {
    errors.push(`${relativePath}: ${error.message}`);
    return null;
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validatePackage(pkg, relativePath, { rootPackage = false } = {}) {
  if (!pkg) {
    return;
  }

  if (typeof pkg.name !== "string" || pkg.name.trim() === "") {
    errors.push(`${relativePath}: package name must be a non-empty string`);
  }

  if (typeof pkg.version !== "string" || pkg.version.trim() === "") {
    errors.push(`${relativePath}: package version must be a non-empty string`);
  }

  if (pkg.scripts !== undefined && !isObject(pkg.scripts)) {
    errors.push(`${relativePath}: scripts must be an object when present`);
  }

  if (pkg.dependencies !== undefined && !isObject(pkg.dependencies)) {
    errors.push(`${relativePath}: dependencies must be an object when present`);
  }

  if (pkg.devDependencies !== undefined && !isObject(pkg.devDependencies)) {
    errors.push(`${relativePath}: devDependencies must be an object when present`);
  }

  if (rootPackage) {
    if (pkg.private !== true) {
      errors.push(`${relativePath}: monorepo root package should be private`);
    }

    if (!Array.isArray(pkg.workspaces)) {
      errors.push(`${relativePath}: workspaces must be an array`);
    }
  }
}

function workspaceDirectories(pattern) {
  if (typeof pattern !== "string") {
    errors.push("package.json: workspace entries must be strings");
    return [];
  }

  if (!pattern.endsWith("/*")) {
    const absolutePath = path.join(root, pattern);
    return fs.existsSync(absolutePath) ? [pattern] : [];
  }

  const base = pattern.slice(0, -2);
  const absoluteBase = path.join(root, base);
  if (!fs.existsSync(absoluteBase)) {
    warnings.push(`${pattern}: workspace base directory does not exist yet`);
    return [];
  }

  return fs
    .readdirSync(absoluteBase, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(base, entry.name).replaceAll(path.sep, "/"));
}

const rootPackage = readJson("package.json");
validatePackage(rootPackage, "package.json", { rootPackage: true });

const workspaces = Array.isArray(rootPackage?.workspaces) ? rootPackage.workspaces : [];
const workspacePackageFiles = [];

for (const pattern of workspaces) {
  for (const directory of workspaceDirectories(pattern)) {
    const packagePath = path.join(directory, "package.json").replaceAll(path.sep, "/");
    if (fs.existsSync(path.join(root, packagePath))) {
      workspacePackageFiles.push(packagePath);
    } else {
      warnings.push(`${directory}: no package.json yet`);
    }
  }
}

for (const packagePath of workspacePackageFiles) {
  validatePackage(readJson(packagePath), packagePath);
}

if (warnings.length > 0) {
  console.warn("Frontend metadata warnings:");
  for (const warning of warnings) {
    console.warn(`- ${warning}`);
  }
}

if (errors.length > 0) {
  console.error("Frontend metadata errors:");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(`Frontend metadata OK (${workspacePackageFiles.length} workspace package(s) found).`);

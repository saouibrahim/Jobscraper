import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const authPanel = fs.readFileSync(
  path.join(root, "apps", "web", "components", "auth-panel.tsx"),
  "utf8"
);
const gate = fs.readFileSync(
  path.join(root, "apps", "web", "components", "app-auth-gate.tsx"),
  "utf8"
);
const providers = fs.readFileSync(
  path.join(root, "apps", "web", "components", "providers.tsx"),
  "utf8"
);

const checks = [
  ["Clerk sign-in has a mount fallback", authPanel.includes("<SignIn") && authPanel.includes("fallback={<AuthMountFallback")],
  ["Clerk sign-up has a mount fallback", authPanel.includes("<SignUp") && authPanel.match(/fallback={<AuthMountFallback/g)?.length === 2],
  ["Auth clicks are not intercepted", !authPanel.includes("onClickCapture")],
  ["No artificial nine-second auth timer remains", !authPanel.includes("9000")],
  ["Protected app waits for Clerk", gate.includes("if (!isLoaded)") && gate.includes("if (!userId)")],
  ["Clerk routes point to dedicated pages", providers.includes('signInUrl="/login"') && providers.includes('signUpUrl="/signup"')]
];

for (const [name, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
}
if (checks.some(([, passed]) => !passed)) {
  process.exitCode = 1;
}

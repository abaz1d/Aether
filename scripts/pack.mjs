import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = process.cwd();
const distDir = resolve(root, "dist");
const firefoxTmpDir = resolve(root, ".tmp-dist-firefox");

if (!existsSync(distDir)) {
  console.error("dist/ directory not found. Run `npm run build` first.");
  process.exit(1);
}

function createZip(sourceDir, outName) {
  const outPath = resolve(root, outName);
  rmSync(outPath, { force: true });
  execFileSync("zip", ["-r", "-q", outPath, ".", "-x", "*.DS_Store*"], {
    cwd: sourceDir,
    stdio: "inherit",
  });
  return outPath;
}

// 1. Chromium bundle (GitHub Releases, Microsoft Edge Add-ons, Chrome Web Store)
createZip(distDir, "aether-chromium.zip");
console.log("✔ Chromium & Edge bundle created: aether-chromium.zip");

// 2. Firefox MV3 bundle (Mozilla Add-ons / about:debugging)
rmSync(firefoxTmpDir, { recursive: true, force: true });
mkdirSync(firefoxTmpDir, { recursive: true });
cpSync(distDir, firefoxTmpDir, { recursive: true });

const manifestPath = resolve(firefoxTmpDir, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

manifest.background = {
  scripts: ["service-worker.js"],
  type: "module",
};
// the _favicon API is Chrome-only; Firefox would reject the unknown permission
manifest.optional_permissions = (manifest.optional_permissions ?? []).filter((p) => p !== "favicon");
manifest.browser_specific_settings = {
  gecko: {
    id: "aether-glass-newtab@aether.dev",
    strict_min_version: "121.0",
  },
};

writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
createZip(firefoxTmpDir, "aether-firefox.zip");
rmSync(firefoxTmpDir, { recursive: true, force: true });
console.log("✔ Firefox MV3 bundle created: aether-firefox.zip");

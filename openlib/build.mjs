import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
process.chdir(fileURLToPath(new URL("../ui/", import.meta.url)));
// The upstream postinstall script requires a POSIX shell.
await mkdir("public/3rdparty/workbox", { recursive: true });
for (const mod of [
  "sw",
  "core",
  "strategies",
  "routing",
  "navigation-preload",
  "precaching",
]) {
  const file = "workbox-" + mod + (mod === "sw" ? ".js" : ".prod.js");
  await copyFile(
    "node_modules/workbox-" + mod + "/build/" + file,
    "public/3rdparty/workbox/" + file,
  );
}
const build = spawnSync(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build"],
  { stdio: "inherit" },
);
process.exitCode = build.status ?? 1;

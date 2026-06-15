import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(path.join(standalone, "server.js"))) {
  throw new Error("Standalone build not found. Run `npm run build` first.");
}

await mkdir(path.join(standalone, ".next"), { recursive: true });
await cp(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"), {
  recursive: true,
  force: true,
});

const publicDirectory = path.join(root, "public");
if (existsSync(publicDirectory)) {
  await cp(publicDirectory, path.join(standalone, "public"), {
    recursive: true,
    force: true,
  });
}

import { cpSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Capacitor regenerates mobile/android in CI, so HiMeet launcher icons live here and are merged after `cap add android`.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "native/android/res");
const resDir = resolve(root, "android/app/src/main/res");

mkdirSync(resDir, { recursive: true });
cpSync(src, resDir, { recursive: true });

console.log("Applied native icon resources");

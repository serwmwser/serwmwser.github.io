// Copies tracked native Android overrides into mobile/android after `npx cap add android`.
// mobile/android is generated in CI and ignored by git, so edits there alone would not ship in the APK.
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "native/android");
const javaDir = resolve(root, "android/app/src/main/java/online/himeet/app");
const manifest = resolve(root, "android/app/src/main/AndroidManifest.xml");
const resDir = resolve(root, "android/app/src/main/res");

mkdirSync(javaDir, { recursive: true });
copyFileSync(resolve(source, "MainActivity.java"), resolve(javaDir, "MainActivity.java"));
copyFileSync(resolve(source, "HmAuthPlugin.java"), resolve(javaDir, "HmAuthPlugin.java"));
copyFileSync(resolve(source, "AndroidManifest.xml"), manifest);
cpSync(resolve(source, "res"), resDir, { recursive: true });
console.log("Applied native Android overrides");

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const plistPath = resolve(process.cwd(), "ios/App/App/Info.plist");
if (!existsSync(plistPath)) process.exit(0);
let plist = readFileSync(plistPath, "utf8");
if (!plist.includes("</dict>")) throw new Error("Generated iOS Info.plist has no root dictionary");
if (!plist.includes("<key>NSAlarmKitUsageDescription</key>")) {
  const close = plist.lastIndexOf("</dict>");
  const entry = [
    "    <key>NSAlarmKitUsageDescription</key>",
    "    <string>HiMeet schedules the alarms you create in your diary.</string>"
  ].join("\n");
  plist = plist.slice(0, close) + entry + "\n" + plist.slice(close);
  writeFileSync(plistPath, plist, "utf8");
}

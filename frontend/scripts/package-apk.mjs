import { copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = "android/app/build/outputs/apk/debug";
const metadata = JSON.parse(readFileSync(join(dir, "output-metadata.json"), "utf8"));
const [apk] = metadata.elements;
if (metadata.applicationId !== "com.planttribe.app" || metadata.elements.length !== 1 ||
    !Number.isSafeInteger(apk.versionCode) || apk.versionCode < 1 ||
    !/^\d+(\.\d+)*$/.test(apk.versionName) || apk.outputFile !== "app-debug.apk") {
  throw new Error("Unexpected Android build metadata");
}
const output = join(dir, `PlantTribe-v${apk.versionName}-code${apk.versionCode}.apk`);
copyFileSync(join(dir, apk.outputFile), output);
console.log("Upload this APK to the public Drive folder:", output);

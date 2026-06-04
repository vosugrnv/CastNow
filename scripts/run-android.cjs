/**
 * macOS: dùng JDK/Android SDK qua run-android-with-studio-jdk.sh (tránh "Unable to locate a Java Runtime").
 * Các nền tảng khác: npx expo run:android (đặt JAVA_HOME / ANDROID_HOME nếu cần).
 */
const { spawnSync } = require("child_process");
const path = require("path");

const root = path.join(__dirname, "..");
process.chdir(root);
const forwarded = process.argv.slice(2);

if (process.platform === "darwin") {
  const sh = path.join(__dirname, "run-android-with-studio-jdk.sh");
  const r = spawnSync("bash", [sh, ...forwarded], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

const r = spawnSync("npx", ["expo", "run:android", ...forwarded], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(r.status ?? 1);

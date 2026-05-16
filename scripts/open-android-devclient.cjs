/**
 * Khi Metro đã chạy (--localhost + URL 127.0.0.1:8081): adb reverse + mở lại dev client với đúng URL.
 * Dùng khi app treo Reload hoặc vẫn giữ session cũ.
 */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function findAdb() {
  const win = process.platform === "win32";
  const name = win ? "adb.exe" : "adb";
  const bases = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Android", "Sdk"),
    process.env.USERPROFILE && path.join(process.env.USERPROFILE, "AppData", "Local", "Android", "Sdk"),
    process.env.HOME && path.join(process.env.HOME, "Library", "Android", "sdk"),
  ].filter(Boolean);

  for (const base of bases) {
    const p = path.join(base, "platform-tools", name);
    if (fs.existsSync(p)) return p;
  }
  const r = win
    ? spawnSync("cmd", ["/c", "where adb"], { encoding: "utf8" })
    : spawnSync("sh", ["-c", "command -v adb"], { encoding: "utf8" });
  if (r.status === 0 && r.stdout) {
    const line = r.stdout.trim().split(/\r?\n/)[0];
    if (line && fs.existsSync(line)) return line;
  }
  return null;
}

function run(adb, args) {
  const r = spawnSync(adb, args, { stdio: "inherit", shell: false, cwd: root });
  return r.status ?? 0;
}

const adb = findAdb();
if (!adb) {
  console.error("[CastNow] Không tìm thấy adb. Cài Platform-Tools hoặc đặt ANDROID_HOME.");
  process.exit(1);
}

const devUrl = "castnow://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081";

run(adb, ["reverse", "tcp:8081", "tcp:8081"]);
run(adb, ["shell", "am", "force-stop", "com.castnow"]);
run(adb, ["shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", devUrl]);

console.log("\n[CastNow] Đã reverse cổng 8081 + mở lại dev client (127.0.0.1:8081). Giữ Metro đang chạy.\n");

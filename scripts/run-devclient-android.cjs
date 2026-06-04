/**
 * Emulator Android:
 * - adb reverse tcp:8081 → bundle qua http://localhost:8081 (ổn định trên AVD).
 * - Mặc định: expo --localhost (tránh URL LAN 192.168.x.x — emulator hay treo "Reloading").
 * - Tuỳ chọn: thêm --tunnel (qua Expo tunnel) hoặc --lan (IP máy, máy thật/USB debug).
 * Tự tìm adb.exe nếu chưa có trong PATH (Android Studio SDK).
 */
const { spawnSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
process.chdir(root);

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

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: opts.shell ?? false, cwd: root, ...opts });
  return r.status ?? 0;
}

/**
 * Windows: không spawn trực tiếp `npx.cmd` (dễ `spawn EINVAL` với shell:false).
 * Dùng `cmd.exe /d /c npx …` — tương đương gõ lệnh trong terminal, không cần `shell: true` trên spawn Node.
 */
function runNpxSync(npxArgs) {
  if (process.platform === "win32") {
    const r = spawnSync("cmd.exe", ["/d", "/c", "npx", ...npxArgs], {
      stdio: "inherit",
      cwd: root,
      windowsHide: true,
    });
    return r.status ?? 0;
  }
  const r = spawnSync("npx", npxArgs, { stdio: "inherit", cwd: root });
  return r.status ?? 0;
}

function spawnNpx(npxArgs) {
  if (process.platform === "win32") {
    return spawn("cmd.exe", ["/d", "/c", "npx", ...npxArgs], {
      stdio: "inherit",
      cwd: root,
      windowsHide: true,
    });
  }
  return spawn("npx", npxArgs, { stdio: "inherit", cwd: root });
}

runNpxSync(["kill-port", "8081"]);

const adb = findAdb();
if (!adb) {
  console.error(
    "\n[CastNow] Không tìm thấy adb (Android Platform-Tools).\n" +
      "  • Cài Android Studio → SDK Manager → Android SDK Platform-Tools\n" +
      "  • Hoặc thêm vào PATH: …\\Android\\Sdk\\platform-tools\n" +
      "  • Hoặc đặt ANDROID_HOME = thư mục Sdk (chứa platform-tools)\n" +
      "Sau đó chạy lại: npm run start:devclient:android\n",
  );
  process.exit(1);
}

console.log("[CastNow] Dùng adb:", adb);
const rev = run(adb, ["reverse", "tcp:8081", "tcp:8081"], { shell: false });
if (rev !== 0) {
  console.error("[CastNow] adb reverse thất bại — bật emulator / bật USB debugging (adb devices).");
  process.exit(1);
}

/** Dev client package — phải đã cài (Gradle) trước khi Metro mở Android; trùng app.json android.package */
const ANDROID_DEV_PACKAGE = "com.castnow";
const pmCheck = spawnSync(adb, ["shell", "pm", "path", ANDROID_DEV_PACKAGE], {
  encoding: "utf8",
});
const devClientInstalled =
  pmCheck.status === 0 && typeof pmCheck.stdout === "string" && pmCheck.stdout.includes("package:");
if (!devClientInstalled) {
  console.error(
    "\n" +
      "══════════════════════════════════════════════════════════════════════\n" +
      "  CastNow: chưa có development build trên thiết bị / emulator\n" +
      "  (package: " +
      ANDROID_DEV_PACKAGE +
      ")\n" +
      "══════════════════════════════════════════════════════════════════════\n\n" +
      "  Cài app native một lần (build Gradle), rồi chạy lại lệnh Metro này:\n\n" +
      "    npm run android\n\n" +
      "  Nếu macOS báo thiếu Java Runtime, dùng JDK kèm Android Studio:\n\n" +
      "    npm run android:studio\n\n" +
      "  Sau khi cài xong, mở lại Metro (npm run start:devclient:android) rồi bấm a hoặc mở app CastNow.\n" +
      "  Chi tiết: README.md → Development build (Mapbox…)\n" +
      "  Expo: https://docs.expo.dev/development/build/\n\n",
  );
  process.exit(1);
}

const wantClear = process.argv.includes("--clear");
const useTunnel = process.argv.includes("--tunnel");
const useLan = process.argv.includes("--lan");

const expoArgs = ["expo", "start", "--dev-client", "--port", "8081"];
if (useTunnel) {
  expoArgs.push("--tunnel");
  console.log("[CastNow] Chế độ --tunnel (chậm hơn, dùng khi localhost+reverse vẫn treo).\n");
} else if (useLan) {
  expoArgs.push("--host", "lan");
  console.log("[CastNow] Chế độ LAN (URL dùng IP máy — chủ yếu cho thiết bị thật).\n");
} else {
  expoArgs.push("--localhost");
  console.log(
    "[CastNow] Chế độ localhost + adb reverse — URL bundle dạng http://localhost:8081 (phù hợp AVD).\n",
  );
}
if (wantClear) expoArgs.push("--clear");

const child = spawnNpx(expoArgs);
child.on("exit", (code) => process.exit(code ?? 0));

/**
 * Metro + dev client:
 * - macOS: tự gắn ANDROID_HOME + PATH (adb) để phím `a` thấy thiết bị.
 * - Nếu có ít nhất một thiết bị adb (emulator / máy USB): `adb reverse tcp:8081`
 *   và thêm `--localhost` cho Expo — tránh bundle URL dạng http://192.168.x.x:8081
 *   mà Android emulator không kết nối được (ConnectException).
 * - Dùng `npm run start:devclient:android` hoặc thêm `--lan` / `--tunnel` nếu cần chủ động.
 */
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const root = path.join(__dirname, "..");
process.chdir(root);

function applyAndroidEnv() {
  if (process.platform !== "darwin") return;
  const sdk = path.join(os.homedir(), "Library", "Android", "sdk");
  const adb = path.join(sdk, "platform-tools", "adb");
  if (!fs.existsSync(adb)) return;
  if (!process.env.ANDROID_HOME) process.env.ANDROID_HOME = sdk;
  if (!process.env.ANDROID_SDK_ROOT) process.env.ANDROID_SDK_ROOT = sdk;
  const pt = path.join(sdk, "platform-tools");
  const em = path.join(sdk, "emulator");
  process.env.PATH = `${pt}:${em}:${process.env.PATH || ""}`;
}

function findAdb() {
  const name = process.platform === "win32" ? "adb.exe" : "adb";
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

  const r =
    process.platform === "win32"
      ? spawnSync("cmd", ["/c", "where adb"], { encoding: "utf8" })
      : spawnSync("sh", ["-c", "command -v adb"], { encoding: "utf8" });
  if (r.status === 0 && r.stdout) {
    const line = r.stdout.trim().split(/\r?\n/)[0];
    if (line && fs.existsSync(line)) return line;
  }
  return null;
}

/** Các dòng `serial<TAB>device` */
function listAdbDeviceSerials(adb) {
  const r = spawnSync(adb, ["devices"], { encoding: "utf8" });
  if (r.status !== 0 || typeof r.stdout !== "string") return [];
  const out = [];
  for (const line of r.stdout.split(/\r?\n/).slice(1)) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const [serial, state] = parts;
    if (state === "device") out.push(serial);
  }
  return out;
}

/** Mỗi thiết bị một reverse (bắt buộc khi có nhiều adb). */
function tryAdbReverse8081(adb, serials) {
  let anyOk = false;
  for (const s of serials) {
    const rr = spawnSync(adb, ["-s", s, "reverse", "tcp:8081", "tcp:8081"], {
      encoding: "utf8",
    });
    if (rr.status === 0) anyOk = true;
  }
  return anyOk;
}

applyAndroidEnv();

const extraFlags = process.argv.slice(2);
const userWantsLan = extraFlags.includes("--lan") || extraFlags.some((f) => f === "--host" || f.startsWith("--host="));
const userWantsTunnel = extraFlags.includes("--tunnel");
const userHasLocalhost = extraFlags.includes("--localhost");

const expoArgs = ["expo", "start", "--dev-client", "--port", "8081"];

let useLocalhost = userHasLocalhost;
if (!userWantsLan && !userWantsTunnel) {
  const adb = findAdb();
  if (adb && fs.existsSync(adb)) {
    const serials = listAdbDeviceSerials(adb);
    if (serials.length === 0) {
      console.log(
        "[CastNow] Chưa có thiết bị trong `adb devices` — bật emulator / cắm máy trước; AVD + URL 192.168.x.x dễ lỗi ConnectException.\n",
      );
    } else if (tryAdbReverse8081(adb, serials)) {
      useLocalhost = true;
      if (!userHasLocalhost) {
        console.log(
          "[CastNow] adb reverse tcp:8081 → Metro dùng --localhost (tránh 192.168.x.x trên emulator).\n",
        );
      }
    }
  }
}

if (useLocalhost && !userHasLocalhost) expoArgs.push("--localhost");
expoArgs.push(...extraFlags);

const kill = spawnSync("npx", ["kill-port", "8081"], { stdio: "inherit", cwd: root, shell: false });
if (kill.status !== 0 && kill.status !== null) process.exit(kill.status ?? 1);

const child = spawn("npx", expoArgs, { stdio: "inherit", cwd: root, shell: false });
child.on("exit", (code) => process.exit(code ?? 0));

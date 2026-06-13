import * as Application from "expo-application";
import { Platform } from "react-native";

export type AppNativeVersionPolicy = {
  min_semver_android: string;
  min_semver_ios: string;
  min_android_version_code: number | null;
  min_ios_build_number: number | null;
  android_store_url: string | null;
  ios_store_url: string | null;
};

/** So sánh semver dạng x.y.z (số nguyên từng đoạn). */
export function compareSemver(a: string, b: string): number {
  const pa = a.trim().split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.trim().split(".").map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na !== nb) return na > nb ? 1 : -1;
  }
  return 0;
}

function semverBelow(current: string, min: string): boolean {
  return compareSemver(current, min) < 0;
}

function buildCodeBelow(currentBuildStr: string, minCode: number | null | undefined): boolean {
  if (minCode == null || !Number.isFinite(minCode)) return false;
  const c = parseInt(String(currentBuildStr).trim(), 10);
  if (!Number.isFinite(c)) return false;
  return c < minCode;
}

/**
 * true = phải chặn app và bắt người dùng cài bản build store mới (theo chính sách trên Supabase).
 */
export function shouldForceNativeUpdate(policy: AppNativeVersionPolicy): boolean {
  const sem = Application.nativeApplicationVersion?.trim() ?? "0.0.0";
  const build = Application.nativeBuildVersion?.trim() ?? "0";

  if (Platform.OS === "android") {
    const minSem = (policy.min_semver_android ?? "0.0.0").trim() || "0.0.0";
    if (semverBelow(sem, minSem)) return true;
    if (buildCodeBelow(build, policy.min_android_version_code)) return true;
    return false;
  }

  if (Platform.OS === "ios") {
    const minSem = (policy.min_semver_ios ?? "0.0.0").trim() || "0.0.0";
    if (semverBelow(sem, minSem)) return true;
    if (buildCodeBelow(build, policy.min_ios_build_number)) return true;
    return false;
  }

  return false;
}

export function storeUrlForPlatform(policy: AppNativeVersionPolicy): string {
  if (Platform.OS === "android") {
    const u = policy.android_store_url?.trim();
    return u && u.startsWith("http") ? u : "https://play.google.com/store/apps/details?id=com.castnow";
  }
  const u = policy.ios_store_url?.trim();
  return u && u.startsWith("http") ? u : "https://apps.apple.com/app/id6761297457";
}

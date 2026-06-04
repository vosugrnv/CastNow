import { useEffect, useRef } from "react";
import { Alert, type AlertButton } from "react-native";

import type { MarketplaceJob } from "../contexts/MarketplaceContext";

const RECENT_MS = 3 * 60 * 1000;

/**
 * Khi có tin casting mở vừa tạo (vài phút gần đây), hiện một lần Alert — tránh spam lúc mở app với tin cũ.
 */
export function useAlertRecentOpenJobs(
  openJobs: MarketplaceJob[],
  enabled: boolean,
  alertTitle: string,
  formatBody: (job: MarketplaceJob) => string,
  buildExtraButtons?: (job: MarketplaceJob) => AlertButton[],
  dismissLabel: string = "OK",
): void {
  const alertedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;
    const now = Date.now();
    for (const job of openJobs) {
      if (alertedIdsRef.current.has(job.id)) continue;
      const createdMs = new Date(job.createdAt).getTime();
      const age = now - createdMs;
      if (age < 0 || age > RECENT_MS) continue;
      alertedIdsRef.current.add(job.id);
      const extra = buildExtraButtons?.(job) ?? [];
      const buttons: AlertButton[] = [
        ...extra,
        { text: dismissLabel, style: extra.length > 0 ? "cancel" : "default" },
      ];
      Alert.alert(alertTitle, formatBody(job), buttons);
      return;
    }
  }, [openJobs, enabled, alertTitle, formatBody, buildExtraButtons, dismissLabel]);
}

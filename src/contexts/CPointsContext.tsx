import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CPOINTS_VND_PER_BASE_POINT,
  formatCPointsDisplay,
  pointsEarnedFromOrderVnd,
  tierFromLifetimePoints,
  type LoyaltyTierKey,
} from "../lib/cPoints";
import { insertAppNotification } from "../lib/supabaseService";
import { isSupabaseConfigured } from "../lib/supabase";
import { isCastNowPartner } from "../lib/partnerAccess";
import { useLocale } from "./LocaleContext";
import { useMarketplace } from "./MarketplaceContext";
import { useUser } from "./UserContext";

export type CPointsHistoryEntry = {
  id: string;
  kind: "earn" | "redeem";
  points: number;
  amountVnd?: number;
  jobId?: string;
  publicCode?: string;
  title: string;
  createdAt: string;
};

type CPointsStore = {
  lifetimeEarned: number;
  availableBalance: number;
  awardedJobIds: string[];
  history: CPointsHistoryEntry[];
};

const STORAGE_PREFIX = "castnow_cpoints_v1_";

const emptyStore: CPointsStore = {
  lifetimeEarned: 0,
  availableBalance: 0,
  awardedJobIds: [],
  history: [],
};

type CPointsContextValue = {
  isPartner: boolean;
  lifetimeEarned: number;
  availableBalance: number;
  tier: LoyaltyTierKey;
  pointsDisplay: string;
  history: CPointsHistoryEntry[];
  refresh: () => Promise<void>;
};

const CPointsContext = createContext<CPointsContextValue | undefined>(undefined);

function storageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

async function loadStore(uid: string): Promise<CPointsStore> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(uid));
    if (!raw) return { ...emptyStore };
    const parsed = JSON.parse(raw) as Partial<CPointsStore>;
    return {
      lifetimeEarned: Number(parsed.lifetimeEarned) || 0,
      availableBalance: Number(parsed.availableBalance) || 0,
      awardedJobIds: Array.isArray(parsed.awardedJobIds) ? parsed.awardedJobIds.map(String) : [],
      history: Array.isArray(parsed.history) ? (parsed.history as CPointsHistoryEntry[]) : [],
    };
  } catch {
    return { ...emptyStore };
  }
}

async function saveStore(uid: string, store: CPointsStore): Promise<void> {
  await AsyncStorage.setItem(storageKey(uid), JSON.stringify(store));
}

export function CPointsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { t } = useLocale();
  const { jobs, bids } = useMarketplace();
  const uid = user?.authUid;
  const isPartner = isCastNowPartner(user);

  const [store, setStore] = useState<CPointsStore>(emptyStore);

  const refresh = useCallback(async () => {
    if (!uid || !isPartner) {
      setStore(emptyStore);
      return;
    }
    setStore(await loadStore(uid));
  }, [uid, isPartner]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!uid || !isPartner) return;

    let cancelled = false;

    const syncCompletedJobs = async () => {
      const current = await loadStore(uid);
      let next = { ...current };
      let changed = false;
      /** Mỗi lần cộng điểm mới trong vòng lặp — gửi thông báo sau khi lưu (hỗ trợ nhiều đơn hoàn thành cùng lúc). */
      const earnNotifications: { entry: CPointsHistoryEntry; balanceAfter: number }[] = [];

      /** Điểm cộng: `pointsEarnedFromOrderVnd` áp dụng hệ số Vàng 1.2 / Bạch kim 1.4 theo hạng tích lũy hiện tại. */
      for (const job of jobs) {
        if (job.status !== "completed" || job.assignedWorkerId !== uid) continue;
        if (next.awardedJobIds.includes(job.id)) continue;

        const bid = bids.find((b) => b.id === job.selectedBidId) ?? bids.find(
          (b) => b.jobId === job.id && b.workerId === uid && b.approved,
        );
        const amountVnd = bid?.quoteAmount ?? job.budgetTotal ?? 0;
        if (amountVnd < CPOINTS_VND_PER_BASE_POINT) {
          next.awardedJobIds = [...next.awardedJobIds, job.id];
          changed = true;
          continue;
        }

        const tierAtEarn = tierFromLifetimePoints(next.lifetimeEarned);
        const earned = pointsEarnedFromOrderVnd(amountVnd, tierAtEarn);
        if (earned <= 0) {
          next.awardedJobIds = [...next.awardedJobIds, job.id];
          changed = true;
          continue;
        }

        const entry: CPointsHistoryEntry = {
          id: `earn-${job.id}-${Date.now()}`,
          kind: "earn",
          points: earned,
          amountVnd,
          jobId: job.id,
          publicCode: job.publicCode,
          title: job.serviceTitle || "Hoàn thành đơn casting",
          createdAt: new Date().toISOString(),
        };

        next = {
          lifetimeEarned: next.lifetimeEarned + earned,
          availableBalance: next.availableBalance + earned,
          awardedJobIds: [...next.awardedJobIds, job.id],
          history: [entry, ...next.history].slice(0, 200),
        };
        earnNotifications.push({ entry, balanceAfter: next.availableBalance });
        changed = true;
      }

      if (changed && !cancelled) {
        await saveStore(uid, next);
        setStore(next);
        /** Thông báo cPoints (server) — mỗi lần cộng thực sự trong vòng lặp. */
        if (isSupabaseConfigured && earnNotifications.length > 0) {
          for (const { entry: lastEarn, balanceAfter } of earnNotifications) {
            if (lastEarn.points <= 0) continue;
            try {
              await insertAppNotification({
                targetUserId: uid,
                eventType: "cpoints_earn",
                title: t("notif.customer.cpointsEarnTitle"),
                body: t("notif.customer.cpointsEarnBody", {
                  points: formatCPointsDisplay(lastEarn.points),
                  balance: formatCPointsDisplay(balanceAfter),
                  code: lastEarn.publicCode?.trim() || "",
                }),
                payload: {
                  event_type: "cpoints_earn",
                  points: String(lastEarn.points),
                  balanceAfter: String(balanceAfter),
                  jobId: lastEarn.jobId ?? "",
                  publicCode: lastEarn.publicCode ?? "",
                },
              });
            } catch {
              /* offline / RLS — không chặn tích điểm */
            }
          }
        }
      }
    };

    void syncCompletedJobs();
    return () => {
      cancelled = true;
    };
  }, [uid, isPartner, jobs, bids, t]);

  const tier = useMemo(() => tierFromLifetimePoints(store.lifetimeEarned), [store.lifetimeEarned]);

  const value = useMemo<CPointsContextValue>(
    () => ({
      isPartner,
      lifetimeEarned: store.lifetimeEarned,
      availableBalance: store.availableBalance,
      tier,
      pointsDisplay: formatCPointsDisplay(store.availableBalance),
      history: store.history,
      refresh,
    }),
    [isPartner, store, tier, refresh],
  );

  return <CPointsContext.Provider value={value}>{children}</CPointsContext.Provider>;
}

export function useCPoints(): CPointsContextValue {
  const ctx = useContext(CPointsContext);
  if (!ctx) {
    throw new Error("useCPoints must be used within CPointsProvider");
  }
  return ctx;
}

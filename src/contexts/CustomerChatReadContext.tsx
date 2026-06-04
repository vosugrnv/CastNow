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
  countWorkerMessagesUnreadForCustomerWorker,
  jobBelongsToCustomer,
  partnerChatReadKey,
} from "../lib/marketplacePairChat";
import type { MarketplaceBid, MarketplaceJob, MarketplaceMessage } from "./MarketplaceContext";
import { useMarketplace } from "./MarketplaceContext";
import { useUser } from "./UserContext";

const storageKeyV2 = (uid: string) => `castnow_customer_chat_read_v2_${uid}`;

/** @deprecated Dùng partnerChatReadKey — giữ để tương thích đọc cũ nếu cần. */
export function chatThreadKey(jobId: string, workerId: string): string {
  return `${jobId}|${workerId}`;
}

type CustomerChatReadContextValue = {
  readAtIsoByKey: Record<string, string>;
  /** false trong lúc load AsyncStorage lần đầu sau khi có uid — tránh nhấp nháy chấm đỏ. */
  readMapReady: boolean;
  markThreadReadThrough: (customerId: string, workerId: string, readThroughIso: string) => void;
};

const CustomerChatReadContext = createContext<CustomerChatReadContextValue | undefined>(undefined);

function hasUnreadWorkerChatForCustomer(
  customerId: string,
  customerDisplayName: string | undefined,
  customerPhone: string | undefined,
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  messages: MarketplaceMessage[],
  readAtIsoByKey: Record<string, string>,
): boolean {
  const jobById = new Map(jobs.map((j) => [j.id, j] as const));
  const workers = new Set<string>();
  for (const b of bids) {
    const j = jobById.get(b.jobId);
    if (j && jobBelongsToCustomer(j, customerId, customerDisplayName, customerPhone)) workers.add(b.workerId);
  }
  for (const m of messages) {
    const j = jobById.get(m.jobId);
    if (j && jobBelongsToCustomer(j, customerId, customerDisplayName, customerPhone)) workers.add(m.workerId);
  }
  for (const w of workers) {
    const rk = partnerChatReadKey(customerId, w);
    const n = countWorkerMessagesUnreadForCustomerWorker(
      messages,
      jobs,
      bids,
      customerId,
      customerDisplayName,
      w,
      readAtIsoByKey[rk],
      customerPhone,
    );
    if (n > 0) return true;
  }
  return false;
}

async function loadReadMap(uid: string): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(storageKeyV2(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

async function persistReadMap(uid: string, map: Record<string, string>): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKeyV2(uid), JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function CustomerChatReadProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const uid = user?.authUid?.trim() ?? "";
  const [readAtIsoByKey, setReadAtIsoByKey] = useState<Record<string, string>>({});
  const [readMapReady, setReadMapReady] = useState(!uid);

  useEffect(() => {
    if (!uid) {
      setReadAtIsoByKey({});
      setReadMapReady(true);
      return;
    }
    let cancelled = false;
    setReadMapReady(false);
    void loadReadMap(uid).then((map) => {
      if (cancelled) return;
      setReadAtIsoByKey(map);
      setReadMapReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const markThreadReadThrough = useCallback(
    (customerId: string, workerId: string, readThroughIso: string) => {
      if (!uid) return;
      const key = partnerChatReadKey(customerId, workerId);
      const incoming = new Date(readThroughIso).getTime();
      if (!Number.isFinite(incoming)) return;

      setReadAtIsoByKey((prev) => {
        const prevIso = prev[key];
        const prevTs = prevIso ? new Date(prevIso).getTime() : 0;
        const nextTs = Math.max(prevTs, incoming);
        const nextIso = new Date(nextTs).toISOString();
        if (nextIso === prevIso) return prev;
        const next = { ...prev, [key]: nextIso };
        void persistReadMap(uid, next);
        return next;
      });
    },
    [uid],
  );

  const value = useMemo(
    () => ({
      readAtIsoByKey,
      readMapReady,
      markThreadReadThrough,
    }),
    [readAtIsoByKey, readMapReady, markThreadReadThrough],
  );

  return <CustomerChatReadContext.Provider value={value}>{children}</CustomerChatReadContext.Provider>;
}

export function useCustomerChatRead(): CustomerChatReadContextValue {
  const ctx = useContext(CustomerChatReadContext);
  if (!ctx) {
    throw new Error("useCustomerChatRead must be used within CustomerChatReadProvider");
  }
  return ctx;
}

/** Chấm đỏ chat trang chủ: có tin worker trên luồng chat cặp, sau mốc đã đọc. */
export function useCustomerHomeChatUnreadDot(): boolean {
  const { user } = useUser();
  const { jobs, bids, messages } = useMarketplace();
  const { readAtIsoByKey, readMapReady } = useCustomerChatRead();

  return useMemo(() => {
    const customerId = user?.authUid?.trim() ?? "";
    const customerDisplayName = user?.displayName?.trim();
    const customerPhone = user?.phoneNumber?.trim();
    if (!customerId || !readMapReady) return false;
    return hasUnreadWorkerChatForCustomer(
      customerId,
      customerDisplayName,
      customerPhone,
      jobs,
      bids,
      messages,
      readAtIsoByKey,
    );
  }, [user?.authUid, user?.displayName, user?.phoneNumber, jobs, bids, messages, readAtIsoByKey, readMapReady]);
}

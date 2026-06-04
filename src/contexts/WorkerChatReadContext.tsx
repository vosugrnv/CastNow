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
  countCustomerMessagesUnreadForWorkerThread,
  customerThreadKeyFromJob,
  jobIdsForWorkerPartnerThread,
  workerRelatedToJob,
} from "../lib/marketplacePairChat";
import type { MarketplaceBid, MarketplaceJob, MarketplaceMessage } from "./MarketplaceContext";
import { useMarketplace } from "./MarketplaceContext";
import { useUser } from "./UserContext";

const storageKey = (workerUid: string) => `castnow_worker_chat_read_v1_${workerUid}`;

type WorkerChatReadContextValue = {
  readAtIsoByPairKey: Record<string, string>;
  readMapReady: boolean;
  markPairThreadReadThrough: (pairKey: string, readThroughIso: string) => void;
};

const WorkerChatReadContext = createContext<WorkerChatReadContextValue | undefined>(undefined);

function hasUnreadCustomerMessageForWorker(
  workerId: string,
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  messages: MarketplaceMessage[],
  readAtIsoByPairKey: Record<string, string>,
): boolean {
  const pairKeys = new Set<string>();
  for (const job of jobs) {
    if (!workerRelatedToJob(job, workerId, bids)) continue;
    pairKeys.add(customerThreadKeyFromJob(job));
  }
  for (const pk of pairKeys) {
    const jobIds = jobIdsForWorkerPartnerThread(jobs, bids, pk, workerId);
    const hasActivity =
      messages.some((m) => m.workerId === workerId && jobIds.has(m.jobId)) ||
      bids.some((b) => b.workerId === workerId && jobIds.has(b.jobId));
    if (!hasActivity) continue;
    const n = countCustomerMessagesUnreadForWorkerThread(
      messages,
      jobs,
      bids,
      pk,
      workerId,
      readAtIsoByPairKey[pk],
    );
    if (n > 0) return true;
  }
  return false;
}

async function loadReadMap(uid: string): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(uid));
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
    await AsyncStorage.setItem(storageKey(uid), JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function WorkerChatReadProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const uid = user?.authUid?.trim() ?? "";
  const [readAtIsoByPairKey, setReadAtIsoByPairKey] = useState<Record<string, string>>({});
  const [readMapReady, setReadMapReady] = useState(!uid);

  useEffect(() => {
    if (!uid) {
      setReadAtIsoByPairKey({});
      setReadMapReady(true);
      return;
    }
    let cancelled = false;
    setReadMapReady(false);
    void loadReadMap(uid).then((map) => {
      if (cancelled) return;
      setReadAtIsoByPairKey(map);
      setReadMapReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const markPairThreadReadThrough = useCallback(
    (pairKey: string, readThroughIso: string) => {
      if (!uid) return;
      const key = pairKey.trim();
      const incoming = new Date(readThroughIso).getTime();
      if (!Number.isFinite(incoming)) return;

      setReadAtIsoByPairKey((prev) => {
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
      readAtIsoByPairKey,
      readMapReady,
      markPairThreadReadThrough,
    }),
    [readAtIsoByPairKey, readMapReady, markPairThreadReadThrough],
  );

  return <WorkerChatReadContext.Provider value={value}>{children}</WorkerChatReadContext.Provider>;
}

export function useWorkerChatRead(): WorkerChatReadContextValue {
  const ctx = useContext(WorkerChatReadContext);
  if (!ctx) {
    throw new Error("useWorkerChatRead must be used within WorkerChatReadProvider");
  }
  return ctx;
}

/** Chấm đỏ / badge: có tin khách sau mốc đọc trên bất kỳ luồng pair nào. */
export function useWorkerAnyCustomerUnread(): boolean {
  const { user } = useUser();
  const { jobs, bids, messages } = useMarketplace();
  const { readAtIsoByPairKey, readMapReady } = useWorkerChatRead();

  return useMemo(() => {
    const workerId = user?.authUid?.trim() ?? "";
    if (!workerId || !readMapReady) return false;
    return hasUnreadCustomerMessageForWorker(workerId, jobs, bids, messages, readAtIsoByPairKey);
  }, [user?.authUid, jobs, bids, messages, readAtIsoByPairKey, readMapReady]);
}

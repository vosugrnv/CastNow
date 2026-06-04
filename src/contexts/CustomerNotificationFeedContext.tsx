import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { MarketplaceJob } from "./MarketplaceContext";
import { useMarketplace } from "./MarketplaceContext";
import { useUser } from "./UserContext";
import { partnerNotificationRoleLabel } from "../lib/castingPartnerLabel";
import { getNotifications } from "../lib/supabaseService";
import { isSupabaseConfigured } from "../lib/supabase";
import { useLocale } from "./LocaleContext";

export type CustomerNotifKind =
  | "job_published"
  | "new_bid"
  | "partner_selected"
  | "awaiting_partner_fee"
  | "job_completed"
  | "payment_invoice"
  | "wallet_balance"
  | "remote";

export type CustomerNotifItem = {
  id: string;
  kind: CustomerNotifKind;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  jobId?: string;
  dedupeKey?: string;
};

const STORAGE_KEY = (uid: string) => `castnow_customer_notif_feed_v2_${uid}`;
const DEDUPE_KEY = (uid: string) => `castnow_customer_notif_dedupe_v1_${uid}`;

type CustomerNotificationFeedContextType = {
  items: CustomerNotifItem[];
  unreadCount: number;
  append: (item: Omit<CustomerNotifItem, "read"> & { read?: boolean }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  refreshRemote: () => Promise<void>;
};

const CustomerNotificationFeedContext = createContext<CustomerNotificationFeedContextType | undefined>(
  undefined,
);

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(n))} đ`;
}

async function loadDedupe(uid: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(DEDUPE_KEY(uid));
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

async function saveDedupe(uid: string, set: Set<string>): Promise<void> {
  await AsyncStorage.setItem(DEDUPE_KEY(uid), JSON.stringify([...set].slice(-400)));
}

async function loadItems(uid: string): Promise<CustomerNotifItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomerNotifItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 200) : [];
  } catch {
    return [];
  }
}

async function saveItems(uid: string, items: CustomerNotifItem[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY(uid), JSON.stringify(items.slice(0, 200)));
}

function CustomerMarketplaceNotificationSync() {
  const { user } = useUser();
  const { t, locale } = useLocale();
  const { jobs, bids, invoices } = useMarketplace();
  const { append } = useCustomerNotificationFeed();
  const uid = user?.authUid?.trim() ?? "";
  const prevRef = useRef<{
    jobs: Map<string, { status: string; paymentStatus?: string }>;
    bidIds: Set<string>;
    invIds: Set<string>;
    ready: boolean;
  } | null>(null);

  useEffect(() => {
    if (!uid) {
      prevRef.current = null;
      return;
    }

    const myJobIds = new Set(jobs.filter((j) => j.customerId === uid).map((j) => j.id));
    const myJobs = jobs.filter((j) => j.customerId === uid);

    const snapshotJob = (j: MarketplaceJob) => ({
      status: j.status,
      paymentStatus: j.paymentStatus,
    });

    if (!prevRef.current) {
      prevRef.current = {
        jobs: new Map(myJobs.map((j) => [j.id, snapshotJob(j)])),
        bidIds: new Set(bids.filter((b) => myJobIds.has(b.jobId)).map((b) => b.id)),
        invIds: new Set(invoices.filter((i) => myJobIds.has(i.jobId)).map((i) => i.id)),
        ready: true,
      };
      return;
    }

    const prev = prevRef.current;

    for (const job of myJobs) {
      const was = prev.jobs.get(job.id);
      const now = snapshotJob(job);

      if (!was) {
        const pubDedupe = job.publicCode ? `published:code:${job.publicCode}` : `published:${job.id}`;
        const pubOk =
          job.status === "open" &&
          (job.paymentStatus === "escrow_held" ||
            job.paymentStatus === "pending_payment" ||
            job.paymentStatus === "none" ||
            job.paymentStatus == null);
        if (pubOk) {
          append({
            id: `ev-${job.id}-pub-${Date.now()}`,
            kind: "job_published",
            title: t("notif.customer.jobPublishedTitle"),
            body: t("notif.customer.jobPublishedBody", {
              code: job.publicCode ?? job.id.slice(0, 8),
              service: job.serviceTitle,
            }),
            createdAt: new Date().toISOString(),
            dedupeKey: pubDedupe,
            jobId: job.id,
          });
        }
      } else {
        if (was.status === "open" && now.status === "awaiting_partner_fee") {
          const role = partnerNotificationRoleLabel(locale, job.providerType);
          append({
            id: `ev-${job.id}-fee-${Date.now()}`,
            kind: "awaiting_partner_fee",
            title: t("notif.customer.awaitingPartnerFeeTitle"),
            body: t("notif.customer.awaitingPartnerFeeBody", {
              role,
              code: job.publicCode ?? "",
            }),
            createdAt: new Date().toISOString(),
            dedupeKey: `awaiting_fee:${job.id}`,
            jobId: job.id,
          });
        } else if (was.status !== "assigned" && now.status === "assigned" && job.assignedWorkerName) {
          const role = partnerNotificationRoleLabel(locale, job.providerType);
          append({
            id: `ev-${job.id}-sel-${Date.now()}`,
            kind: "partner_selected",
            title: t("notif.customer.partnerSelectedTitle"),
            body: t("notif.customer.partnerSelectedBody", {
              role,
              name: job.assignedWorkerName,
              code: job.publicCode ?? "",
            }),
            createdAt: new Date().toISOString(),
            dedupeKey: `assigned:${job.id}`,
            jobId: job.id,
          });
        } else if (was.status !== "completed" && now.status === "completed") {
          const role = partnerNotificationRoleLabel(locale, job.providerType);
          append({
            id: `ev-${job.id}-done-${Date.now()}`,
            kind: "job_completed",
            title: t("notif.customer.jobCompletedTitle"),
            body: t("notif.customer.jobCompletedBody", {
              role,
              name: job.assignedWorkerName ?? role,
              code: job.publicCode ?? "",
            }),
            createdAt: new Date().toISOString(),
            dedupeKey: `completed:${job.id}`,
            jobId: job.id,
          });
        }
      }
    }

    for (const bid of bids) {
      if (!myJobIds.has(bid.jobId)) continue;
      if (prev.bidIds.has(bid.id)) continue;
      const job = jobs.find((j) => j.id === bid.jobId);
      if (!job || job.customerId !== uid) continue;
      if (job.status !== "open") continue;
      const role = partnerNotificationRoleLabel(locale, job.providerType);
      append({
        id: `ev-bid-${bid.id}-${Date.now()}`,
        kind: "new_bid",
        title: t("notif.customer.newBidTitle"),
        body: t("notif.customer.newBidBody", {
          role,
          name: bid.workerName,
          amount: formatVnd(bid.quoteAmount),
          code: job.publicCode ?? "",
        }),
        createdAt: bid.createdAt || new Date().toISOString(),
        dedupeKey: `bid:${bid.id}`,
        jobId: job.id,
      });
    }

    for (const inv of invoices) {
      if (!myJobIds.has(inv.jobId)) continue;
      if (prev.invIds.has(inv.id)) continue;
      append({
        id: `ev-inv-${inv.id}-${Date.now()}`,
        kind: "payment_invoice",
        title: t("notif.customer.invoiceTitle"),
        body: t("notif.customer.invoiceBody", {
          amount: formatVnd(inv.amount),
          service: inv.serviceTitle,
          partner: inv.workerName,
        }),
        createdAt: inv.createdAt,
        dedupeKey: `inv:${inv.id}`,
        jobId: inv.jobId,
      });
    }

    prevRef.current = {
      jobs: new Map(myJobs.map((j) => [j.id, snapshotJob(j)])),
      bidIds: new Set(bids.filter((b) => myJobIds.has(b.jobId)).map((b) => b.id)),
      invIds: new Set(invoices.filter((i) => myJobIds.has(i.jobId)).map((i) => i.id)),
      ready: true,
    };
  }, [uid, jobs, bids, invoices, append, t, locale]);

  return null;
}

function formatWalletNotifMoney(n: number, locale: string): string {
  const loc = locale === "en" ? "en-US" : "vi-VN";
  return `${new Intl.NumberFormat(loc).format(Math.round(Math.abs(n)))} đ`;
}

export function CustomerNotificationFeedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { t, locale } = useLocale();
  const [items, setItems] = useState<CustomerNotifItem[]>([]);
  const dedupeRef = useRef<Set<string>>(new Set());

  const uid = user?.authUid?.trim() ?? "";

  useEffect(() => {
    let cancelled = false;
    if (!uid) {
      setItems([]);
      dedupeRef.current = new Set();
      return;
    }
    void (async () => {
      const [loaded, dedupe] = await Promise.all([loadItems(uid), loadDedupe(uid)]);
      if (!cancelled) {
        setItems(loaded);
        dedupeRef.current = dedupe;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const append = useCallback((item: Omit<CustomerNotifItem, "read"> & { read?: boolean }) => {
    if (!uid) return;
    const key = item.dedupeKey ?? item.id;
    if (dedupeRef.current.has(key)) return;
    dedupeRef.current.add(key);
    void saveDedupe(uid, dedupeRef.current);

    const next: CustomerNotifItem = {
      ...item,
      read: item.read ?? false,
    };
    setItems((prev) => {
      const merged = [next, ...prev].slice(0, 200);
      void saveItems(uid, merged);
      return merged;
    });
  }, [uid]);

  const markRead = useCallback(
    (id: string) => {
      if (!uid) return;
      setItems((prev) => {
        const merged = prev.map((x) => (x.id === id ? { ...x, read: true } : x));
        void saveItems(uid, merged);
        return merged;
      });
    },
    [uid],
  );

  const markAllRead = useCallback(() => {
    if (!uid) return;
    setItems((prev) => {
      const merged = prev.map((x) => ({ ...x, read: true }));
      void saveItems(uid, merged);
      return merged;
    });
  }, [uid]);

  const refreshRemote = useCallback(async () => {
    if (!uid || !isSupabaseConfigured) return;
    try {
      const rows = await getNotifications(uid);
      const remoteItems: CustomerNotifItem[] = (rows as Record<string, unknown>[]).map((r) => {
        const id = String(r.id ?? "");
        const eventType = String(r.event_type ?? "");

        if (eventType === "wallet_balance") {
          const p = r.payload;
          const pl =
            p && typeof p === "object" && !Array.isArray(p) ? (p as Record<string, unknown>) : null;
          const rawDelta = pl?.deltaVnd;
          const rawBal = pl?.balanceAfterVnd;
          const delta =
            typeof rawDelta === "number" ? rawDelta : typeof rawDelta === "string" ? Number(rawDelta) : NaN;
          const bal =
            typeof rawBal === "number" ? rawBal : typeof rawBal === "string" ? Number(rawBal) : NaN;
          if (Number.isFinite(delta) && Number.isFinite(bal)) {
            const credit = delta >= 0;
            const sign = credit ? "+" : "−";
            return {
              id: `remote-${id}`,
              kind: "wallet_balance" as const,
              title: credit
                ? t("notif.customer.walletBalanceTitleCredit")
                : t("notif.customer.walletBalanceTitleDebit"),
              body: t("notif.customer.walletBalanceBody", {
                sign,
                amount: formatWalletNotifMoney(delta, locale),
                balance: formatWalletNotifMoney(bal, locale),
              }),
              createdAt: String(r.created_at ?? new Date().toISOString()),
              read: r.read_at != null,
              dedupeKey: `remote:${id}`,
            };
          }
        }

        return {
          id: `remote-${id}`,
          kind: "remote" as const,
          title: String(r.title ?? ""),
          body: String(r.body ?? ""),
          createdAt: String(r.created_at ?? new Date().toISOString()),
          read: r.read_at != null,
          dedupeKey: `remote:${id}`,
          jobId: (() => {
            const p = r.payload;
            if (
              p &&
              typeof p === "object" &&
              "jobId" in p &&
              typeof (p as { jobId?: unknown }).jobId === "string"
            ) {
              return (p as { jobId: string }).jobId;
            }
            return undefined;
          })(),
        };
      });
      setItems((prev) => {
        const locals = prev.filter((x) => !x.id.startsWith("remote-"));
        const merged = [...remoteItems, ...locals].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        void saveItems(uid, merged.slice(0, 200));
        return merged.slice(0, 200);
      });
    } catch {
      /* offline */
    }
  }, [uid, t, locale]);

  const unreadCount = useMemo(() => items.filter((x) => !x.read).length, [items]);

  const value = useMemo(
    () => ({
      items,
      unreadCount,
      append,
      markRead,
      markAllRead,
      refreshRemote,
    }),
    [items, unreadCount, append, markRead, markAllRead, refreshRemote],
  );

  return (
    <CustomerNotificationFeedContext.Provider value={value}>
      {children}
      <CustomerMarketplaceNotificationSync />
    </CustomerNotificationFeedContext.Provider>
  );
}

export function useCustomerNotificationFeed(): CustomerNotificationFeedContextType {
  const ctx = useContext(CustomerNotificationFeedContext);
  if (!ctx) {
    throw new Error("useCustomerNotificationFeed must be used within CustomerNotificationFeedProvider");
  }
  return ctx;
}

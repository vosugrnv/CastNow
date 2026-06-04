import { useMemo } from "react";

import type { MarketplaceBid, MarketplaceJob, MarketplaceMessage } from "../contexts/MarketplaceContext";
import {
  countCustomerMessagesUnreadForWorkerThread,
  customerThreadKeyFromJob,
  jobIdsForWorkerPartnerThread,
  workerRelatedToJob,
} from "../lib/marketplacePairChat";

import type { TranslationValues } from "../i18n/types";

export type WorkerChatRow = {
  pairKey: string;
  customerName: string;
  lastText: string;
  lastSenderRole: "customer" | "worker" | null;
  lastAt: number;
  unread: number;
};

type TFn = (key: string, values?: TranslationValues) => string;

export function useWorkerChatRows(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  messages: MarketplaceMessage[],
  workerId: string,
  readAtIsoByPairKey: Record<string, string>,
  readMapReady: boolean,
  t: TFn,
): WorkerChatRow[] {
  return useMemo<WorkerChatRow[]>(() => {
    if (!workerId) return [];

    const pairCustomerName = new Map<string, string>();
    for (const job of jobs) {
      if (!workerRelatedToJob(job, workerId, bids)) continue;
      const pk = customerThreadKeyFromJob(job);
      if (!pairCustomerName.has(pk)) {
        pairCustomerName.set(pk, job.customerName?.trim() || t("worker.chat.customerFallback"));
      }
    }

    const map = new Map<string, WorkerChatRow>();

    for (const [pk, customerName] of pairCustomerName) {
      const jobIds = jobIdsForWorkerPartnerThread(jobs, bids, pk, workerId);

      const bidsNewestFirst = [...bids].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      for (const bid of bidsNewestFirst) {
        if (bid.workerId !== workerId || !jobIds.has(bid.jobId)) continue;
        if (!map.has(pk)) {
          map.set(pk, {
            pairKey: pk,
            customerName,
            lastText: bid.introMessage?.trim()
              ? `${bid.workerName || t("worker.common.castnowPartner")}: ${bid.introMessage.trim()}`
              : t("chat.bidPreview"),
            lastSenderRole: "worker",
            lastAt: new Date(bid.createdAt).getTime() || 0,
            unread: 0,
          });
        }
      }

      for (const msg of messages) {
        if (msg.workerId !== workerId || !jobIds.has(msg.jobId)) continue;
        const at = new Date(msg.createdAt).getTime() || 0;
        const existing = map.get(pk);
        if (!existing) {
          map.set(pk, {
            pairKey: pk,
            customerName,
            lastText:
              msg.senderRole === "customer"
                ? msg.text
                : `${t("worker.chat.youPrefix")}${msg.text}`,
            lastSenderRole: msg.senderRole,
            lastAt: at,
            unread: 0,
          });
        } else if (at >= existing.lastAt) {
          existing.lastText =
            msg.senderRole === "customer" ? msg.text : `${t("worker.chat.youPrefix")}${msg.text}`;
          existing.lastSenderRole = msg.senderRole;
          existing.lastAt = at;
        }
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        unread: readMapReady
          ? countCustomerMessagesUnreadForWorkerThread(
              messages,
              jobs,
              bids,
              item.pairKey,
              workerId,
              readAtIsoByPairKey[item.pairKey],
            )
          : 0,
      }))
      .sort((a, b) => b.lastAt - a.lastAt);
  }, [bids, jobs, messages, readAtIsoByPairKey, readMapReady, t, workerId]);
}

export function formatWorkerChatRelativeShort(at: number, t: TFn): string {
  if (!at) return "";
  const diff = Date.now() - at;
  if (diff < 60_000) return t("worker.chat.justNow");
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}p`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d`;
  const d = new Date(at);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

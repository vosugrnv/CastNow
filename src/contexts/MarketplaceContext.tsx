import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { InteractionManager } from "react-native";

import { isSupabaseConfigured } from "../lib/supabase";
import { emulatorPerformanceModeActive } from "../lib/runtimeTargets";

import {
  approveMarketplaceBid,
  completeMarketplaceJobAsCustomer,
  createMarketplaceJob,
  createMarketplaceMessage,
  getMarketplaceSnapshot,
  notifyNewJobForCity,
  subscribeMarketplaceChanges,
  upsertMarketplaceBid,
} from "../lib/supabaseService";
import { useUser } from "./UserContext";
import { jobPosts } from "../data/bookingMock";

const STORAGE_KEY = "castnow_marketplace_state_v1";

export type JobStatus = "open" | "assigned" | "completed";

export type MarketplaceJob = {
  id: string;
  /** Khách đăng việc (profile id) — dùng để lọc danh sách cho khách & ẩn việc với thợ bị chặn */
  customerId?: string;
  serviceTitle: string;
  providerType?: "model" | "photographer";
  serviceCategory?: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressDetail: string;
  city: string;
  schedule: string;
  note: string;
  status: JobStatus;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  selectedBidId?: string;
  lat?: number;
  lng?: number;
  createdAt: string;
  /** Tổng ngân sách casting (VNĐ) — hiển thị cho người đăng */
  budgetTotal?: number;
};

export type MarketplaceBid = {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  workerCity: string;
  quoteAmount: number;
  introMessage: string;
  createdAt: string;
  approved: boolean;
};

export type MarketplaceMessage = {
  id: string;
  jobId: string;
  workerId: string;
  senderRole: "customer" | "worker";
  senderName: string;
  text: string;
  createdAt: string;
};

export type MarketplaceInvoice = {
  id: string;
  jobId: string;
  workerId: string;
  customerName: string;
  workerName: string;
  serviceTitle: string;
  amount: number;
  createdAt: string;
};

type MarketplaceState = {
  jobs: MarketplaceJob[];
  bids: MarketplaceBid[];
  messages: MarketplaceMessage[];
  invoices: MarketplaceInvoice[];
};

type CreateJobInput = {
  serviceTitle: string;
  providerType?: "model" | "photographer";
  serviceCategory?: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressDetail: string;
  lat?: number;
  lng?: number;
  schedule: string;
  note: string;
  budgetTotal?: number;
};

type SubmitBidInput = {
  jobId: string;
  workerId: string;
  workerName: string;
  workerCity: string;
  quoteAmount: number;
  introMessage: string;
};

type SendMessageInput = {
  jobId: string;
  workerId: string;
  senderRole: "customer" | "worker";
  senderName: string;
  text: string;
};

type MarketplaceContextValue = {
  jobs: MarketplaceJob[];
  bids: MarketplaceBid[];
  messages: MarketplaceMessage[];
  invoices: MarketplaceInvoice[];
  createJobPost: (input: CreateJobInput) => Promise<MarketplaceJob>;
  submitBid: (input: SubmitBidInput) => Promise<void>;
  sendMessage: (input: SendMessageInput) => Promise<void>;
  approveWorkerBid: (jobId: string, bidId: string) => Promise<void>;
  completeJobAsCustomer: (jobId: string) => Promise<void>;
};

const MarketplaceContext = createContext<MarketplaceContextValue | undefined>(undefined);

function parseCity(addressDetail: string): string {
  const chunks = addressDetail.split(",").map((c) => c.trim()).filter(Boolean);
  return chunks[chunks.length - 1] || "TP.HCM";
}

function isUuid(v: string | undefined): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function seedState(): MarketplaceState {
  const jobs: MarketplaceJob[] = jobPosts.map((item) => ({
    id: item.id,
    customerId: undefined,
    serviceTitle: item.title,
    providerType: undefined,
    serviceCategory: undefined,
    customerName: item.contactLine.split("-")[0]?.trim() || "Khách hàng",
    customerPhone: item.contactLine.split("-")[1]?.trim() || "Chưa cập nhật",
    addressLabel: item.addressLabel,
    addressDetail: item.addressDetail,
    city: parseCity(item.addressDetail),
    schedule: item.schedule,
    note: "",
    status: item.status === "accepted" ? "assigned" : item.status === "completed" ? "completed" : "open",
    createdAt: new Date().toISOString(),
    budgetTotal: item.budgetTotal,
  }));
  return { jobs, bids: [], messages: [], invoices: [] };
}

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [state, setState] = useState<MarketplaceState>(seedState);
  const canSyncRemote = isSupabaseConfigured && isUuid(user?.authUid);

  const commit = useCallback((updater: (prev: MarketplaceState) => MarketplaceState) => {
    setState((prev) => {
      const next = updater(prev);
      // Defer JSON.stringify + ghi AsyncStorage để không block main thread khi state lớn.
      InteractionManager.runAfterInteractions(() => {
        try {
          AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        } catch {
          // ignore serialization errors
        }
      });
      return next;
    });
  }, []);

  const replaceByRemote = useCallback(
    (remote: MarketplaceState) => {
      commit(() => remote);
    },
    [commit],
  );

  const pullRemoteSnapshot = useCallback(async () => {
    if (!canSyncRemote) return;
    try {
      const snapshot = await getMarketplaceSnapshot();
      replaceByRemote({
        jobs: snapshot.jobs.map((job) => ({
          id: job.id,
          customerId: job.customerId,
          serviceTitle: job.serviceTitle,
          providerType: job.providerType,
          serviceCategory: job.serviceCategory,
          customerName: job.customerName,
          customerPhone: job.customerPhone,
          addressLabel: job.addressLabel,
          addressDetail: job.addressDetail,
          city: job.city,
          schedule: job.schedule,
          note: job.note,
          status: job.status,
          assignedWorkerId: job.assignedWorkerId,
          assignedWorkerName: job.assignedWorkerName,
          selectedBidId: job.selectedBidId,
          lat: job.lat,
          lng: job.lng,
          createdAt: job.createdAt,
          budgetTotal: job.budgetTotal,
        })),
        bids: snapshot.bids.map((bid) => ({
          id: bid.id,
          jobId: bid.jobId,
          workerId: bid.workerId,
          workerName: bid.workerName,
          workerCity: bid.workerCity,
          quoteAmount: bid.quoteAmount,
          introMessage: bid.introMessage,
          approved: bid.approved,
          createdAt: bid.createdAt,
        })),
        messages: snapshot.messages.map((msg) => ({
          id: msg.id,
          jobId: msg.jobId,
          workerId: msg.workerId,
          senderRole: msg.senderRole,
          senderName: msg.senderName,
          text: msg.text,
          createdAt: msg.createdAt,
        })),
        invoices: snapshot.invoices.map((invoice) => ({
          id: invoice.id,
          jobId: invoice.jobId,
          workerId: invoice.workerId,
          customerName: invoice.customerName,
          workerName: invoice.workerName,
          serviceTitle: invoice.serviceTitle,
          amount: invoice.amount,
          createdAt: invoice.createdAt,
        })),
      });
    } catch {
      // keep local cache
    }
  }, [canSyncRemote, replaceByRemote]);

  // Hydrate cache + pull remote sau khi UI render xong để không block main thread.
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (!raw) return;
          try {
            const parsed = JSON.parse(raw) as MarketplaceState;
            if (
              parsed &&
              Array.isArray(parsed.jobs) &&
              Array.isArray(parsed.bids) &&
              Array.isArray(parsed.messages) &&
              Array.isArray(parsed.invoices)
            ) {
              setState(parsed);
            }
          } catch {
            // ignore corrupt cache
          }
        })
        .catch(() => {});
    });
    return () => task.cancel();
  }, []);

  /** Snapshot remote: trên emulator hoãn ~15s để không chồng với UserContext + thông báo + UI (giảm ANR). */
  useEffect(() => {
    let cancelled = false;

    const runPull = (): void => {
      if (!cancelled) void pullRemoteSnapshot();
    };

    if (emulatorPerformanceModeActive()) {
      const t = setTimeout(runPull, 15000);
      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    }

    const task = InteractionManager.runAfterInteractions(runPull);
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [pullRemoteSnapshot]);

  useEffect(() => {
    /** Emulator Android thường kẹt khi chồng WebSocket realtime + decode ảnh — bỏ listener; pull khi vào marketplace vẫn có snapshot effect phía trên. */
    if (!canSyncRemote || emulatorPerformanceModeActive()) return;

    let unsubscribe: (() => void) | undefined;
    /** Gộp các sự kiện realtime liên tiếp (4 bảng) thành tối đa một snapshot / cửa sổ — giảm spike CPU/mạng trên emulator */
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const onRealtimeBump = (): void => {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void pullRemoteSnapshot();
      }, 550);
    };

    const task = InteractionManager.runAfterInteractions(() => {
      unsubscribe = subscribeMarketplaceChanges(onRealtimeBump);
    });

    return () => {
      task.cancel();
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }
      unsubscribe?.();
    };
  }, [canSyncRemote, pullRemoteSnapshot]);

  const createJobPost = useCallback(
    async (input: CreateJobInput) => {
      const now = new Date().toISOString();
      const tempId = `job-${Date.now()}`;
      const optimistic: MarketplaceJob = {
        id: tempId,
        customerId: user?.authUid,
        serviceTitle: input.serviceTitle,
        providerType: input.providerType,
        serviceCategory: input.serviceCategory,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        addressLabel: input.addressLabel,
        addressDetail: input.addressDetail,
        city: parseCity(input.addressDetail),
        schedule: input.schedule,
        note: input.note,
        status: "open",
        lat: input.lat,
        lng: input.lng,
        createdAt: now,
        budgetTotal: input.budgetTotal,
      };

      commit((prev) => ({ ...prev, jobs: [optimistic, ...prev.jobs] }));

      if (!canSyncRemote || !user?.authUid) {
        return optimistic;
      }

      try {
        const remote = await createMarketplaceJob({
          customerId: user.authUid,
          serviceTitle: input.serviceTitle,
          providerType: input.providerType,
          serviceCategory: input.serviceCategory,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          addressLabel: input.addressLabel,
          addressDetail: input.addressDetail,
          city: parseCity(input.addressDetail),
          lat: input.lat,
          lng: input.lng,
          schedule: input.schedule,
          note: input.note,
        });
        commit((prev) => ({
          ...prev,
          jobs: prev.jobs.map((job) =>
            job.id === tempId
              ? {
                  ...job,
                  id: remote.id,
                  customerId: remote.customerId,
                  lat: remote.lat,
                  lng: remote.lng,
                  createdAt: remote.createdAt,
                  budgetTotal: job.budgetTotal ?? remote.budgetTotal,
                  providerType: remote.providerType ?? job.providerType,
                  serviceCategory: remote.serviceCategory ?? job.serviceCategory,
                }
              : job,
          ),
        }));
        await notifyNewJobForCity({
          city: remote.city,
          title: "Công việc mới gần khu vực của bạn",
          body: `${remote.serviceTitle} - ${remote.city}`,
          jobId: remote.id,
          customerId: remote.customerId,
          lat: remote.lat,
          lng: remote.lng,
          radiusKm: 20,
        });
        return {
          ...optimistic,
          id: remote.id,
          customerId: remote.customerId,
          lat: remote.lat,
          lng: remote.lng,
          createdAt: remote.createdAt,
          budgetTotal: remote.budgetTotal ?? optimistic.budgetTotal,
          providerType: remote.providerType ?? optimistic.providerType,
          serviceCategory: remote.serviceCategory ?? optimistic.serviceCategory,
        };
      } catch {
        return optimistic;
      }
    },
    [canSyncRemote, commit, user?.authUid],
  );

  const submitBid = useCallback(
    async (input: SubmitBidInput) => {
      const now = new Date().toISOString();
      const tempId = `bid-${Date.now()}`;
      let optimisticBidId = tempId;
      commit((prev) => {
        const oldBidIndex = prev.bids.findIndex(
          (b) => b.jobId === input.jobId && b.workerId === input.workerId,
        );
        const nextBid: MarketplaceBid = {
          id: oldBidIndex >= 0 ? prev.bids[oldBidIndex].id : tempId,
          jobId: input.jobId,
          workerId: input.workerId,
          workerName: input.workerName,
          workerCity: input.workerCity,
          quoteAmount: input.quoteAmount,
          introMessage: input.introMessage,
          createdAt: now,
          approved: false,
        };
        optimisticBidId = nextBid.id;
        if (oldBidIndex >= 0) {
          const nextBids = [...prev.bids];
          nextBids[oldBidIndex] = nextBid;
          return { ...prev, bids: nextBids };
        }
        return { ...prev, bids: [...prev.bids, nextBid] };
      });

      if (!canSyncRemote) return;
      try {
        const remoteBid = await upsertMarketplaceBid({
          jobId: input.jobId,
          workerId: input.workerId,
          workerName: input.workerName,
          workerCity: input.workerCity,
          quoteAmount: input.quoteAmount,
          introMessage: input.introMessage,
        });
        commit((prev) => ({
          ...prev,
          bids: prev.bids.map((bid) =>
            bid.id === optimisticBidId
              ? {
                  ...bid,
                  id: remoteBid.id,
                  createdAt: remoteBid.createdAt,
                }
              : bid,
          ),
        }));
      } catch {
        // keep optimistic data
      }
    },
    [canSyncRemote, commit],
  );

  const sendMessage = useCallback(
    async (input: SendMessageInput) => {
      const text = input.text.trim();
      if (!text) return;
      const tempId = `msg-${Date.now()}`;
      const message: MarketplaceMessage = {
        id: tempId,
        jobId: input.jobId,
        workerId: input.workerId,
        senderRole: input.senderRole,
        senderName: input.senderName,
        text,
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({ ...prev, messages: [...prev.messages, message] }));

      if (!canSyncRemote) return;
      try {
        const remoteMsg = await createMarketplaceMessage({
          jobId: input.jobId,
          workerId: input.workerId,
          senderRole: input.senderRole,
          senderName: input.senderName,
          text,
        });
        commit((prev) => ({
          ...prev,
          messages: prev.messages.map((msg) =>
            msg.id === tempId ? { ...msg, id: remoteMsg.id, createdAt: remoteMsg.createdAt } : msg,
          ),
        }));
      } catch {
        // keep optimistic data
      }
    },
    [canSyncRemote, commit],
  );

  const completeJobAsCustomer = useCallback(
    async (jobId: string) => {
      if (!user?.authUid) return;
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === jobId && j.status === "assigned" ? { ...j, status: "completed" as const } : j,
        ),
      }));
      if (!canSyncRemote) return;
      try {
        await completeMarketplaceJobAsCustomer({ jobId, customerId: user.authUid });
        await pullRemoteSnapshot();
      } catch {
        await pullRemoteSnapshot();
      }
    },
    [canSyncRemote, commit, pullRemoteSnapshot, user?.authUid],
  );

  const approveWorkerBid = useCallback(
    async (jobId: string, bidId: string) => {
      let selectedBid: MarketplaceBid | undefined;
      commit((prev) => {
        selectedBid = prev.bids.find((b) => b.id === bidId && b.jobId === jobId);
        if (!selectedBid) return prev;

        const nextJobs = prev.jobs.map((job) =>
          job.id === jobId
            ? {
                ...job,
                status: "assigned" as const,
                assignedWorkerId: selectedBid?.workerId,
                assignedWorkerName: selectedBid?.workerName,
                selectedBidId: selectedBid?.id,
              }
            : job,
        );
        const nextBids = prev.bids.map((bid) =>
          bid.jobId === jobId ? { ...bid, approved: bid.id === bidId } : bid,
        );
        const invoice: MarketplaceInvoice = {
          id: `inv-${Date.now()}`,
          jobId,
          workerId: selectedBid.workerId,
          customerName: nextJobs.find((job) => job.id === jobId)?.customerName || "Khách hàng",
          workerName: selectedBid.workerName,
          serviceTitle: nextJobs.find((job) => job.id === jobId)?.serviceTitle || "Dịch vụ",
          amount: selectedBid.quoteAmount,
          createdAt: new Date().toISOString(),
        };
        return { ...prev, jobs: nextJobs, bids: nextBids, invoices: [invoice, ...prev.invoices] };
      });

      if (!selectedBid || !canSyncRemote) return;
      try {
        await approveMarketplaceBid({ jobId, bidId });
        await pullRemoteSnapshot();
      } catch {
        // keep optimistic data
      }
    },
    [canSyncRemote, commit, pullRemoteSnapshot],
  );

  const value = useMemo<MarketplaceContextValue>(
    () => ({
      jobs: state.jobs,
      bids: state.bids,
      messages: state.messages,
      invoices: state.invoices,
      createJobPost,
      submitBid,
      sendMessage,
      approveWorkerBid,
      completeJobAsCustomer,
    }),
    [approveWorkerBid, completeJobAsCustomer, createJobPost, sendMessage, state, submitBid],
  );

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace(): MarketplaceContextValue {
  const context = useContext(MarketplaceContext);
  if (!context) {
    throw new Error("useMarketplace must be used within MarketplaceProvider");
  }
  return context;
}

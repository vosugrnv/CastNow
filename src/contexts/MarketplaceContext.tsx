import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState, InteractionManager, type AppStateStatus } from "react-native";

import { isSupabaseConfigured } from "../lib/supabase";
import { emulatorPerformanceModeActive } from "../lib/runtimeTargets";

import {
  completeMarketplaceJobAsCustomer,
  createMarketplaceJob,
  createMarketplaceMessage,
  customerCancelPartnerMarketplaceSelection,
  customerSelectMarketplaceBid,
  deleteMarketplaceJobOpen,
  getMarketplaceSnapshot,
  notifyNewJobForCity,
  publishMarketplaceJobFree,
  subscribeMarketplaceChanges,
  updateMarketplaceJobOpen,
  upsertMarketplaceBid,
  workerConfirmMarketplaceSelectionFee,
  workerDeclineMarketplaceSelection,
  type MarketplaceMessageRow,
} from "../lib/supabaseService";
import { ensureJobEnglishTranslations } from "../lib/jobContentTranslation";
import { generateLocalJobPublicCode } from "../lib/jobPublicCode";
import { marketplaceJobDisplayTitle } from "../lib/bookingTitles";
import type { JobPostDraft } from "../types/jobPostDraft";
import { useUser } from "./UserContext";
import { jobPosts } from "../data/bookingMock";
import { deriveMarketplaceJobCity } from "../lib/vnCityMatch";

const STORAGE_KEY = "castnow_marketplace_state_v1";

export type JobStatus = "open" | "awaiting_partner_fee" | "assigned" | "completed";

export type MarketplaceJob = {
  id: string;
  /** Khách đăng việc (profile id) — dùng để lọc danh sách cho khách & ẩn tin với đối tác bị chặn */
  customerId?: string;
  /** Ảnh đại diện khách (khi có từ profiles). */
  customerAvatarUrl?: string;
  serviceTitle: string;
  serviceTitleEn?: string;
  providerType?: "model" | "photographer";
  serviceCategory?: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressLabelEn?: string;
  addressDetail: string;
  addressDetailEn?: string;
  city: string;
  schedule: string;
  note: string;
  noteEn?: string;
  status: JobStatus;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  selectedBidId?: string;
  lat?: number;
  lng?: number;
  createdAt: string;
  /** Server: thời điểm bắt đầu chờ đối tác nạp ví / trả phí (sau khi khách chọn). */
  partnerFeeWaitingSince?: string;
  /** Tổng ngân sách casting (VNĐ) — hiển thị cho người đăng */
  budgetTotal?: number;
  /** Mã đơn 10 ký tự (A-Z, 0-9) */
  publicCode?: string;
  paymentStatus?: "pending_payment" | "escrow_held" | "released" | "none" | "partner_fee_paid";
};

export type MarketplaceBid = {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  workerCity: string;
  /** Ảnh đại diện người chào giá (profiles). */
  workerAvatarUrl?: string;
  quoteAmount: number;
  introMessage: string;
  createdAt: string;
  approved: boolean;
  appFeePaid?: number;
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
  /** Đăng tin casting marketplace từ draft (Supabase `publishMarketplaceJobFree`). */
  publishCastingJobFromDraft: (draft: JobPostDraft) => Promise<MarketplaceJob>;
  /** Khách cập nhật tin đang mở từ draft (Supabase `updateMarketplaceJobOpen`). */
  updateCastingJobOpenFromDraft: (jobId: string, draft: JobPostDraft) => Promise<MarketplaceJob>;
  /** Khách xóa tin đang mở (chưa chốt đối tác) — `deleteMarketplaceJobOpen`. */
  deleteCastingJobOpen: (jobId: string) => Promise<void>;
  submitBid: (input: SubmitBidInput) => Promise<void>;
  sendMessage: (input: SendMessageInput) => Promise<void>;
  /** Khách chọn báo giá → tin chờ đối tác xác nhận nhận việc (phí 20% trừ khi đối tác xác nhận; nếu đã trừ đủ từ trước thì không trừ lại). */
  approveWorkerBid: (jobId: string, bidId: string) => Promise<void>;
  /** Khách huỷ chốt sau 15 phút chờ ví/phí — tin mở lại để chọn báo giá khác. */
  customerCancelPartnerSelection: (jobId: string) => Promise<void>;
  /** Đối tác xác nhận nhận việc: trừ phí 20% nếu chưa trừ; đơn đầu cho số dư âm; từ đơn 2 ví ≥ 300k trước khi trừ. */
  workerConfirmSelectionFee: (jobId: string) => Promise<void>;
  /** Đối tác từ chối → tin mở lại cho khách chọn người khác. */
  workerDeclineSelection: (jobId: string) => Promise<void>;
  completeJobAsCustomer: (jobId: string) => Promise<void>;
  /** Kéo snapshot marketplace từ Supabase (jobs/bids/messages/invoices). No-op nếu chưa đăng nhập UUID hoặc chưa cấu hình. */
  refreshMarketplaceRemote: () => Promise<void>;
};

const MarketplaceContext = createContext<MarketplaceContextValue | undefined>(undefined);

function isUuid(v: string | undefined): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function seedState(): MarketplaceState {
  const jobs: MarketplaceJob[] = jobPosts.map((item) => ({
    id: item.id,
    customerId: undefined,
    serviceTitle: item.title,
    serviceTitleEn: item.titleEn,
    providerType: undefined,
    serviceCategory: undefined,
    customerName: item.contactLine.split("-")[0]?.trim() || "Khách hàng",
    customerPhone: item.contactLine.split("-")[1]?.trim() || "Chưa cập nhật",
    addressLabel: item.addressLabel,
    addressLabelEn: item.addressLabelEn,
    addressDetail: item.addressDetail,
    addressDetailEn: item.addressDetailEn,
    city: deriveMarketplaceJobCity(item.addressDetail, item.addressLabel),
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

  /** Realtime INSERT chat — merge ngay; bỏ bản optimistic trùng nội dung khi server echo về trước khi RPC replace id. */
  const onRealtimeMessageInsert = useCallback(
    (msg: MarketplaceMessageRow) => {
      commit((prev) => {
        if (prev.messages.some((m) => m.id === msg.id)) return prev;
        const incoming: MarketplaceMessage = {
          id: msg.id,
          jobId: msg.jobId,
          workerId: msg.workerId,
          senderRole: msg.senderRole,
          senderName: msg.senderName,
          text: msg.text,
          createdAt: msg.createdAt,
        };
        const messages = prev.messages.filter((m) => {
          if (!m.id.startsWith("msg-")) return true;
          return !(
            m.jobId === incoming.jobId &&
            m.workerId === incoming.workerId &&
            m.text === incoming.text &&
            m.senderRole === incoming.senderRole
          );
        });
        return { ...prev, messages: [...messages, incoming] };
      });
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
          publicCode: job.publicCode,
          paymentStatus: job.paymentStatus,
          customerId: job.customerId,
          customerAvatarUrl: job.customerAvatarUrl,
          serviceTitle: job.serviceTitle,
          serviceTitleEn: job.serviceTitleEn,
          providerType: job.providerType,
          serviceCategory: job.serviceCategory,
          customerName: job.customerName,
          customerPhone: job.customerPhone,
          addressLabel: job.addressLabel,
          addressLabelEn: job.addressLabelEn,
          addressDetail: job.addressDetail,
          addressDetailEn: job.addressDetailEn,
          city: job.city,
          schedule: job.schedule,
          note: job.note,
          noteEn: job.noteEn,
          status: job.status,
          assignedWorkerId: job.assignedWorkerId,
          assignedWorkerName: job.assignedWorkerName,
          selectedBidId: job.selectedBidId,
          lat: job.lat,
          lng: job.lng,
          createdAt: job.createdAt,
          partnerFeeWaitingSince: job.partnerFeeWaitingSince ?? job.updatedAt,
          budgetTotal: job.budgetTotal,
        })),
        bids: snapshot.bids.map((bid) => ({
          id: bid.id,
          jobId: bid.jobId,
          workerId: bid.workerId,
          workerName: bid.workerName,
          workerCity: bid.workerCity,
          workerAvatarUrl: bid.workerAvatarUrl,
          quoteAmount: bid.quoteAmount,
          introMessage: bid.introMessage,
          approved: bid.approved,
          createdAt: bid.createdAt,
          appFeePaid: bid.appFeePaid,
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

  const refreshMarketplaceRemote = useCallback(async () => {
    await pullRemoteSnapshot();
  }, [pullRemoteSnapshot]);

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
    /** Gộp bump (job/bid/invoice) thành tối đa một snapshot / 280ms; tin chat INSERT merge riêng (instant). */
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const onRealtimeBump = (): void => {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void pullRemoteSnapshot();
      }, 280);
    };

    const task = InteractionManager.runAfterInteractions(() => {
      unsubscribe = subscribeMarketplaceChanges({
        onBump: onRealtimeBump,
        onMessageInsert: onRealtimeMessageInsert,
      });
    });

    return () => {
      task.cancel();
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }
      unsubscribe?.();
    };
  }, [canSyncRemote, onRealtimeMessageInsert, pullRemoteSnapshot]);

  /** Khi app từ nền trở lại — kéo snapshot để đơn / chat khớp server (bù khi WS realtime tạm ngắt hoặc emulator tắt listener). */
  useEffect(() => {
    if (!canSyncRemote) return;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const onAppState = (next: AppStateStatus) => {
      if (next !== "active") return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        debounce = null;
        void pullRemoteSnapshot();
      }, 450);
    };
    const sub = AppState.addEventListener("change", onAppState);
    return () => {
      sub.remove();
      if (debounce) clearTimeout(debounce);
    };
  }, [canSyncRemote, pullRemoteSnapshot]);

  const createJobPost = useCallback(
    async (input: CreateJobInput) => {
      const now = new Date().toISOString();
      const tempId = `job-${Date.now()}`;
      const optimistic: MarketplaceJob = {
        id: tempId,
        customerId: user?.authUid,
        customerAvatarUrl: user?.avatarUri?.trim() || undefined,
        serviceTitle: input.serviceTitle,
        providerType: input.providerType,
        serviceCategory: input.serviceCategory,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        addressLabel: input.addressLabel,
        addressDetail: input.addressDetail,
        city: deriveMarketplaceJobCity(input.addressDetail, input.addressLabel),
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
          city: deriveMarketplaceJobCity(input.addressDetail, input.addressLabel),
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
          addressDetail: remote.addressDetail,
          addressDetailEn: remote.addressDetailEn,
          addressLabel: remote.addressLabel,
          addressLabelEn: remote.addressLabelEn,
          lat: remote.lat,
          lng: remote.lng,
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
    [canSyncRemote, commit, user?.authUid, user?.avatarUri],
  );

  const mergeJobTranslations = useCallback(
    (jobId: string, en: {
      serviceTitleEn?: string;
      addressLabelEn?: string;
      addressDetailEn?: string;
      noteEn?: string;
    }) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((job) =>
          job.id === jobId
            ? {
                ...job,
                serviceTitleEn: en.serviceTitleEn ?? job.serviceTitleEn,
                addressLabelEn: en.addressLabelEn ?? job.addressLabelEn,
                addressDetailEn: en.addressDetailEn ?? job.addressDetailEn,
                noteEn: en.noteEn ?? job.noteEn,
              }
            : job,
        ),
      }));
    },
    [commit],
  );

  const publishCastingJobFromDraft = useCallback(
    async (draft: JobPostDraft) => {
      const now = new Date().toISOString();
      const tempId = `job-${Date.now()}`;
      const city = deriveMarketplaceJobCity(draft.addressDetail, draft.addressLabel);
      const localCode = generateLocalJobPublicCode();
      const serviceTitleVi =
        draft.serviceTitle ||
        marketplaceJobDisplayTitle(draft.providerKind, draft.serviceCategory, "vi");
      const serviceTitleEn =
        draft.serviceTitleEn ??
        marketplaceJobDisplayTitle(draft.providerKind, draft.serviceCategory, "en");
      const optimistic: MarketplaceJob = {
        id: tempId,
        customerId: user?.authUid,
        customerAvatarUrl: user?.avatarUri?.trim() || undefined,
        serviceTitle: serviceTitleVi,
        serviceTitleEn,
        providerType: draft.providerKind,
        serviceCategory: draft.serviceCategory,
        customerName: draft.customerName,
        customerPhone: draft.customerPhone,
        addressLabel: draft.addressLabel,
        addressDetail: draft.addressDetail,
        city,
        schedule: draft.schedule,
        note: draft.extraRequirements.trim(),
        status: "open",
        lat: draft.lat,
        lng: draft.lng,
        createdAt: now,
        budgetTotal: draft.budgetVnd,
        publicCode: localCode,
        paymentStatus: "none",
      };

      if (!canSyncRemote || !user?.authUid) {
        commit((prev) => ({ ...prev, jobs: [optimistic, ...prev.jobs] }));
        return optimistic;
      }

      try {
        const remote = await publishMarketplaceJobFree({
          customerId: user.authUid,
          serviceTitle: serviceTitleVi,
          providerType: draft.providerKind,
          serviceCategory: draft.serviceCategory,
          customerName: draft.customerName,
          customerPhone: draft.customerPhone,
          addressLabel: draft.addressLabel,
          addressDetail: draft.addressDetail,
          city,
          lat: draft.lat,
          lng: draft.lng,
          schedule: draft.schedule,
          note: draft.extraRequirements.trim(),
          budgetTotal: draft.budgetVnd,
        });
        const published: MarketplaceJob = {
          ...optimistic,
          id: remote.id,
          customerId: remote.customerId,
          customerAvatarUrl: optimistic.customerAvatarUrl,
          publicCode: remote.publicCode ?? localCode,
          paymentStatus: remote.paymentStatus ?? "none",
          budgetTotal: remote.budgetTotal ?? draft.budgetVnd,
          lat: remote.lat,
          lng: remote.lng,
          createdAt: remote.createdAt,
        };
        commit((prev) => ({ ...prev, jobs: [published, ...prev.jobs] }));
        mergeJobTranslations(published.id, { serviceTitleEn });
        void ensureJobEnglishTranslations({
          jobId: published.id,
          serviceTitleEn,
          addressLabel: draft.addressLabel,
          addressDetail: draft.addressDetail,
          note: draft.extraRequirements.trim(),
        })
          .then((payload) => mergeJobTranslations(published.id, payload))
          .catch(() => {});
        await notifyNewJobForCity({
          city: remote.city,
          title: "Công việc mới gần khu vực của bạn",
          body: `${remote.serviceTitle} · Mã ${remote.publicCode ?? ""}`.trim(),
          jobId: remote.id,
          customerId: remote.customerId,
          addressDetail: remote.addressDetail,
          addressDetailEn: remote.addressDetailEn,
          addressLabel: remote.addressLabel,
          addressLabelEn: remote.addressLabelEn,
          lat: remote.lat,
          lng: remote.lng,
        });
        return published;
      } catch (e) {
        throw e;
      }
    },
    [canSyncRemote, commit, mergeJobTranslations, user?.authUid, user?.avatarUri],
  );

  const updateCastingJobOpenFromDraft = useCallback(
    async (jobId: string, draft: JobPostDraft) => {
      const city = deriveMarketplaceJobCity(draft.addressDetail, draft.addressLabel);
      const serviceTitleVi =
        draft.serviceTitle || marketplaceJobDisplayTitle(draft.providerKind, draft.serviceCategory, "vi");
      const serviceTitleEn =
        draft.serviceTitleEn ?? marketplaceJobDisplayTitle(draft.providerKind, draft.serviceCategory, "en");

      if (!user?.authUid) {
        throw new Error("Cần đăng nhập để sửa tin.");
      }

      if (!canSyncRemote) {
        let updated: MarketplaceJob | undefined;
        commit((prev) => {
          const hit = prev.jobs.find((j) => j.id === jobId);
          if (!hit) return prev;
          updated = {
            ...hit,
            serviceTitle: serviceTitleVi,
            serviceTitleEn,
            providerType: draft.providerKind,
            serviceCategory: draft.serviceCategory,
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            addressLabel: draft.addressLabel,
            addressDetail: draft.addressDetail,
            city,
            schedule: draft.schedule,
            note: draft.extraRequirements.trim(),
            lat: draft.lat,
            lng: draft.lng,
            budgetTotal: draft.budgetVnd,
          };
          return { ...prev, jobs: prev.jobs.map((j) => (j.id === jobId ? updated! : j)) };
        });
        if (!updated) throw new Error("Không tìm thấy tin casting.");
        return updated;
      }

      const remote = await updateMarketplaceJobOpen({
        jobId,
        customerId: user.authUid,
        serviceTitle: serviceTitleVi,
        providerType: draft.providerKind,
        serviceCategory: draft.serviceCategory,
        customerName: draft.customerName,
        customerPhone: draft.customerPhone,
        addressLabel: draft.addressLabel,
        addressDetail: draft.addressDetail,
        city,
        lat: draft.lat,
        lng: draft.lng,
        schedule: draft.schedule,
        note: draft.extraRequirements.trim(),
        budgetTotal: draft.budgetVnd,
      });

      await pullRemoteSnapshot();
      mergeJobTranslations(jobId, { serviceTitleEn });
      void ensureJobEnglishTranslations({
        jobId,
        serviceTitleEn,
        addressLabel: draft.addressLabel,
        addressDetail: draft.addressDetail,
        note: draft.extraRequirements.trim(),
      })
        .then((payload) => mergeJobTranslations(jobId, payload))
        .catch(() => {});

      return {
        id: remote.id,
        customerId: remote.customerId,
        customerAvatarUrl: user.avatarUri?.trim() || undefined,
        serviceTitle: remote.serviceTitle,
        serviceTitleEn,
        providerType: remote.providerType ?? draft.providerKind,
        serviceCategory: remote.serviceCategory ?? draft.serviceCategory,
        customerName: remote.customerName,
        customerPhone: remote.customerPhone,
        addressLabel: remote.addressLabel,
        addressDetail: remote.addressDetail,
        city: remote.city,
        schedule: remote.schedule,
        note: remote.note,
        status: remote.status,
        assignedWorkerId: remote.assignedWorkerId,
        assignedWorkerName: remote.assignedWorkerName,
        selectedBidId: remote.selectedBidId,
        lat: remote.lat,
        lng: remote.lng,
        createdAt: remote.createdAt,
        budgetTotal: remote.budgetTotal ?? draft.budgetVnd,
        publicCode: remote.publicCode,
        paymentStatus: remote.paymentStatus,
      };
    },
    [canSyncRemote, commit, mergeJobTranslations, pullRemoteSnapshot, user?.authUid, user?.avatarUri],
  );

  const deleteCastingJobOpen = useCallback(
    async (jobId: string) => {
      if (!user?.authUid) {
        throw new Error("Cần đăng nhập để xóa tin.");
      }

      const stripJob = (prev: MarketplaceState): MarketplaceState => ({
        ...prev,
        jobs: prev.jobs.filter((j) => j.id !== jobId),
        bids: prev.bids.filter((b) => b.jobId !== jobId),
        messages: prev.messages.filter((m) => m.jobId !== jobId),
        invoices: prev.invoices.filter((i) => i.jobId !== jobId),
      });

      if (!canSyncRemote) {
        commit(stripJob);
        return;
      }

      try {
        await deleteMarketplaceJobOpen({ jobId, customerId: user.authUid });
      } catch (e) {
        await pullRemoteSnapshot();
        throw e;
      }
      commit(stripJob);
      await pullRemoteSnapshot();
    },
    [canSyncRemote, commit, pullRemoteSnapshot, user?.authUid],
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

  const submitBid = useCallback(
    async (input: SubmitBidInput) => {
      const now = new Date().toISOString();
      const tempId = `bid-${Date.now()}`;
      let optimisticBidId = tempId;
      let previousIntroTrimmed = "";
      let hadExistingBid = false;
      commit((prev) => {
        const oldBidIndex = prev.bids.findIndex(
          (b) => b.jobId === input.jobId && b.workerId === input.workerId,
        );
        hadExistingBid = oldBidIndex >= 0;
        previousIntroTrimmed = hadExistingBid
          ? (prev.bids[oldBidIndex].introMessage ?? "").trim()
          : "";
        const nextBid: MarketplaceBid = {
          id: oldBidIndex >= 0 ? prev.bids[oldBidIndex].id : tempId,
          jobId: input.jobId,
          workerId: input.workerId,
          workerName: input.workerName,
          workerCity: input.workerCity,
          workerAvatarUrl:
            user?.authUid && input.workerId === user.authUid
              ? user.avatarUri?.trim() || undefined
              : oldBidIndex >= 0
                ? prev.bids[oldBidIndex].workerAvatarUrl
                : undefined,
          quoteAmount: input.quoteAmount,
          introMessage: input.introMessage,
          createdAt: now,
          approved: false,
          appFeePaid: oldBidIndex >= 0 ? prev.bids[oldBidIndex].appFeePaid : undefined,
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
                  appFeePaid: remoteBid.appFeePaid,
                }
              : bid,
          ),
        }));

        const introTrimmed = input.introMessage.trim();
        if (
          introTrimmed.length > 0 &&
          (!hadExistingBid || introTrimmed !== previousIntroTrimmed)
        ) {
          await sendMessage({
            jobId: input.jobId,
            workerId: input.workerId,
            senderRole: "worker",
            senderName: input.workerName,
            text: introTrimmed,
          });
        }
      } catch (e) {
        await pullRemoteSnapshot();
        throw e;
      }
    },
    [canSyncRemote, commit, pullRemoteSnapshot, sendMessage, user?.authUid, user?.avatarUri],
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
      if (!user?.authUid) return;
      commit((prev) => {
        const selectedBid = prev.bids.find((b) => b.id === bidId && b.jobId === jobId);
        if (!selectedBid) return prev;

        const nextJobs = prev.jobs.map((job) =>
          job.id === jobId
            ? {
                ...job,
                status: "awaiting_partner_fee" as const,
                selectedBidId: bidId,
                assignedWorkerId: undefined,
                assignedWorkerName: undefined,
                partnerFeeWaitingSince: new Date().toISOString(),
              }
            : job,
        );
        const nextBids = prev.bids.map((bid) =>
          bid.jobId === jobId ? { ...bid, approved: false } : bid,
        );
        return { ...prev, jobs: nextJobs, bids: nextBids };
      });

      if (!canSyncRemote) return;
      try {
        await customerSelectMarketplaceBid({
          jobId,
          customerId: user.authUid,
          bidId,
        });
        await pullRemoteSnapshot();
      } catch {
        await pullRemoteSnapshot();
      }
    },
    [canSyncRemote, commit, pullRemoteSnapshot, user?.authUid],
  );

  const workerConfirmSelectionFee = useCallback(
    async (jobId: string) => {
      if (!user?.authUid) return;
      if (!canSyncRemote) return;
      try {
        await workerConfirmMarketplaceSelectionFee({ jobId, workerId: user.authUid });
      } catch (e) {
        await pullRemoteSnapshot();
        throw e;
      }
      await pullRemoteSnapshot();
    },
    [canSyncRemote, pullRemoteSnapshot, user?.authUid],
  );

  const workerDeclineSelection = useCallback(
    async (jobId: string) => {
      if (!user?.authUid) return;
      if (!canSyncRemote) return;
      try {
        await workerDeclineMarketplaceSelection({ jobId, workerId: user.authUid });
      } catch (e) {
        await pullRemoteSnapshot();
        throw e;
      }
      await pullRemoteSnapshot();
    },
    [canSyncRemote, pullRemoteSnapshot, user?.authUid],
  );

  const customerCancelPartnerSelection = useCallback(
    async (jobId: string) => {
      if (!user?.authUid) return;
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((job) =>
          job.id === jobId && job.status === "awaiting_partner_fee"
            ? {
                ...job,
                status: "open" as const,
                selectedBidId: undefined,
                assignedWorkerId: undefined,
                assignedWorkerName: undefined,
                partnerFeeWaitingSince: undefined,
              }
            : job,
        ),
        bids: prev.bids.map((bid) => (bid.jobId === jobId ? { ...bid, approved: false } : bid)),
      }));

      if (!canSyncRemote) return;
      try {
        await customerCancelPartnerMarketplaceSelection({
          jobId,
          customerId: user.authUid,
        });
        await pullRemoteSnapshot();
      } catch (e) {
        await pullRemoteSnapshot();
        throw e;
      }
    },
    [canSyncRemote, commit, pullRemoteSnapshot, user?.authUid],
  );

  const value = useMemo<MarketplaceContextValue>(
    () => ({
      jobs: state.jobs,
      bids: state.bids,
      messages: state.messages,
      invoices: state.invoices,
      createJobPost,
      publishCastingJobFromDraft,
      updateCastingJobOpenFromDraft,
      deleteCastingJobOpen,
      submitBid,
      sendMessage,
      approveWorkerBid,
      customerCancelPartnerSelection,
      workerConfirmSelectionFee,
      workerDeclineSelection,
      completeJobAsCustomer,
      refreshMarketplaceRemote,
    }),
    [
      approveWorkerBid,
      completeJobAsCustomer,
      createJobPost,
      customerCancelPartnerSelection,
      publishCastingJobFromDraft,
      updateCastingJobOpenFromDraft,
      deleteCastingJobOpen,
      refreshMarketplaceRemote,
      sendMessage,
      state,
      submitBid,
      workerConfirmSelectionFee,
      workerDeclineSelection,
    ],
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

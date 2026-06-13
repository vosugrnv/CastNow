import React, { startTransition, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useIsFocused, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useLocale } from "../contexts/LocaleContext";
import { useLoginPrompt } from "../contexts/LoginPromptContext";
import {
  localizeJobAddressDetail,
  localizeJobAddressLabel,
  localizeJobNote,
  localizeJobServiceTitle,
} from "../lib/localizeJobContent";
import { useUser } from "../contexts/UserContext";
import { useAppMode } from "../contexts/AppModeContext";
import { useMarketplace } from "../contexts/MarketplaceContext";
import { useCustomerIdsBlockingWorker } from "../hooks/useCustomerIdsBlockingWorker";
import { isSupabaseConfigured } from "../lib/supabase";
import { formatErrorMessage } from "../lib/formatErrorMessage";
import {
  addCustomerBlockedWorker,
  addCustomerFavoriteWorker,
} from "../lib/supabaseService";
import { bookingShadow, bookingTheme } from "../theme/bookingTheme";
import type { CustomerTabsParamList } from "../navigation/customerTabsTypes";
import { useAlertRecentOpenJobs } from "../hooks/useAlertRecentOpenJobs";
import { useWorkerCastingPrefs } from "../hooks/useWorkerCastingPrefs";
import { useWorkerCastingOnline } from "../hooks/useWorkerCastingOnline";
import { filterOpenCastingJobsForWorker } from "../lib/workerPartnerPrefs";
import type { MarketplaceJob } from "../contexts/MarketplaceContext";
import {
  canonicalJobIdForCustomerWorker,
  canonicalJobIdForWorkerPartner,
  customerThreadKeyFromJob,
  messagesForCustomerWorkerThread,
  messagesForWorkerPartnerThread,
} from "../lib/marketplacePairChat";
import { navigateHomeToChatList } from "../lib/navigateHomeTab";
import { openLocationInExternalMaps } from "../lib/openExternalMap";
import { canOpenBookingFlow } from "../lib/bookingAuthGate";
import { marketplaceBidAppFeeVnd } from "../lib/marketplacePartnerFee";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../components/ImeSafeTextInput";

function isUuid(v: string | undefined): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

/** Tin do chính người dùng (khách) đăng — dùng để hiện nút sửa / xóa. */
function isCustomerOwnJob(job: MarketplaceJob, customerUid: string, customerName: string): boolean {
  const uid = customerUid.trim();
  if (isUuid(uid)) {
    return Boolean(job.customerId && job.customerId === uid);
  }
  const me = customerName.trim();
  const poster = job.customerName?.trim() ?? "";
  return me.length > 0 && poster.length > 0 && poster === me;
}

/** Chỉ khi là tin của mình và đang mở nhận chào giá (`open`). */
function canCustomerEditOrDeleteJob(job: MarketplaceJob, customerUid: string, customerName: string): boolean {
  return isCustomerOwnJob(job, customerUid, customerName) && job.status === "open";
}

function normalizeWorkerProfileId(raw: string | undefined): string {
  if (!raw) return "";
  if (raw.startsWith("worker-")) return raw.slice("worker-".length);
  return raw;
}

function workerInitials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return `${p[0][0] ?? "?"}${p[p.length - 1][0] ?? "?"}`.toUpperCase();
}

const money = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)} đ`;

/** DD/MM/YYYY · HH:mm — khi tin không có chuỗi lịch. */
function formatJobPostedScheduleLine(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

const formatQuoteInput = (raw: string): string => {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("vi-VN");
};

const CUSTOMER_CANCEL_SELECTION_WAIT_MS = 15 * 60 * 1000;

function formatCountdownMmSs(totalMs: number): string {
  const s = Math.max(0, Math.ceil(totalMs / 1000));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function canCustomerCancelPartnerSelectionNow(job: MarketplaceJob | null, _tick: number): boolean {
  void _tick;
  if (!job || job.status !== "awaiting_partner_fee") return false;
  const anchor = job.partnerFeeWaitingSince?.trim();
  if (!anchor) return false;
  const t0 = new Date(anchor).getTime();
  if (Number.isNaN(t0)) return false;
  return Date.now() - t0 >= CUSTOMER_CANCEL_SELECTION_WAIT_MS;
}

/** Chưa trừ đủ phí 20%% trên báo giá được chọn — khách mới được huỷ chốt (sau 15 phút). */
function partnerPlatformFeeStillPendingOnBid(bid: { quoteAmount: number; appFeePaid?: number }): boolean {
  const required = marketplaceBidAppFeeVnd(bid.quoteAmount);
  if (required < 1) return true;
  return (bid.appFeePaid ?? 0) < required;
}

function msUntilCustomerCancelPartnerSelection(job: MarketplaceJob | null): number {
  if (!job || job.status !== "awaiting_partner_fee") return 0;
  const anchor = job.partnerFeeWaitingSince?.trim();
  if (!anchor) return CUSTOMER_CANCEL_SELECTION_WAIT_MS;
  const t0 = new Date(anchor).getTime();
  if (Number.isNaN(t0)) return CUSTOMER_CANCEL_SELECTION_WAIT_MS;
  return Math.max(0, CUSTOMER_CANCEL_SELECTION_WAIT_MS - (Date.now() - t0));
}

type ActivityListTab = "all" | "open" | "booked";

type ActivityScreenProps = {
  /**
   * Mở sheet theo job khi tab Activity nhận `openJobId` (CastingSeeking / thông báo).
   * Truyền từ ActivityTabScreen vì `useRoute` trong con có thể không gắn đúng params tab.
   */
  tabActivityOpenJobId?: string;
};

export default function ActivityScreen({ tabActivityOpenJobId }: ActivityScreenProps = {}) {
  const { t, locale } = useLocale();
  const { requestLogin } = useLoginPrompt();
  const route = useRoute<RouteProp<CustomerTabsParamList, "Activity">>();
  const rootNavigation = useNavigation<BottomTabNavigationProp<CustomerTabsParamList>>();
  /** Tránh `Modal` chi tiết job (native) còn hiện khi đã chuyển tab. */
  const isActivityFocused = useIsFocused();
  const { user } = useUser();
  const { jobs, bids, messages, invoices, approveWorkerBid, customerCancelPartnerSelection, sendMessage, completeJobAsCustomer, submitBid, workerConfirmSelectionFee, workerDeclineSelection, refreshMarketplaceRemote, deleteCastingJobOpen } =
    useMarketplace();
  const { mode, isWorkerEnabled } = useAppMode();
  const isWorkerPartnerView = isWorkerEnabled && mode === "worker";

  useFocusEffect(
    useCallback(() => {
      if (!isSupabaseConfigured) return;
      void refreshMarketplaceRemote();
    }, [refreshMarketplaceRemote]),
  );

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeWorkerId, setActiveWorkerId] = useState<string | null>(null);
  const activityDraftRef = useRef<ImeSafeTextInputHandle>(null);
  const activityDraftLiveRef = useRef("");
  const [activityDraftUiGen, bumpActivityDraftUi] = useReducer((x: number) => x + 1, 0);
  const workerIntroRef = useRef<ImeSafeTextInputHandle>(null);
  const [workerQuote, setWorkerQuote] = useState("");
  const [listTab, setListTab] = useState<ActivityListTab>("all");
  /** Làm mới countdown nút huỷ chốt (15 phút). */
  const [partnerCancelWaitTick, setPartnerCancelWaitTick] = useState(0);

  useEffect(() => {
    setListTab("all");
  }, [isWorkerPartnerView]);

  const workerId = user?.authUid ?? "";
  const workerName = user?.displayName?.trim() || t("worker.common.castnowPartner");
  const workerCity = user?.workingCity?.trim() || user?.selectedCity?.trim() || "Hà Nội";
  const blockedCustomerIds = useCustomerIdsBlockingWorker(workerId);
  const castingPrefs = useWorkerCastingPrefs();
  const { online: castingOnline } = useWorkerCastingOnline();

  const statusMap = useMemo(
    (): Record<
      "open" | "awaiting_partner_fee" | "assigned" | "completed",
      { label: string; bg: string; color: string }
    > => ({
      open: { label: t("activity.statusOpen"), bg: "#F5F3FF", color: "#5B21B6" },
      awaiting_partner_fee: {
        label: t("activity.statusAwaitingFee"),
        bg: "#FEF3C7",
        color: "#B45309",
      },
      assigned: { label: t("activity.statusAssigned"), bg: "#EDE9FE", color: "#6D28D9" },
      completed: { label: t("activity.statusCompleted"), bg: "#E0E7FF", color: bookingTheme.colors.primary },
    }),
    [t],
  );

  const customerName = user?.displayName?.trim() || t("activity.customerFallback");
  const customerUid = user?.authUid ?? "";

  const customerJobs = useMemo(() => {
    if (isUuid(customerUid)) {
      const own = jobs.filter((job) => job.customerId === customerUid);
      if (own.length > 0) {
        return [...own].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      }
      const ownJobs = jobs.filter((job) => job.customerName === customerName);
      if (ownJobs.length > 0) {
        return [...ownJobs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      }
      // Đã đăng nhập UUID nhưng không có tin là chủ: không liệt kê cả marketplace.
      return [];
    }
    // Chưa đăng nhập (không có UUID): chỉ khớp theo tên nếu có (demo/offline); không hiển thị mọi tin.
    const ownJobs = jobs.filter((job) => job.customerName === customerName);
    if (ownJobs.length > 0) {
      return [...ownJobs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    }
    return [];
  }, [customerName, customerUid, jobs]);

  const openJobsForWorker = useMemo(
    () =>
      filterOpenCastingJobsForWorker(jobs, {
        blockedCustomerIds,
        workerCity,
        online: castingOnline,
        savedWeeklySchedule: castingPrefs.weeklySchedule,
        savedServiceArea: castingPrefs.serviceArea,
      }),
    [jobs, blockedCustomerIds, workerCity, castingOnline, castingPrefs.weeklySchedule, castingPrefs.serviceArea],
  );

  const awaitingFeeJobsWorker = useMemo(
    () =>
      jobs.filter((job) => {
        if (job.status !== "awaiting_partner_fee" || !job.selectedBidId) return false;
        const sb = bids.find((b) => b.id === job.selectedBidId);
        return sb?.workerId === workerId;
      }),
    [bids, jobs, workerId],
  );

  const assignedJobsWorker = useMemo(
    () => jobs.filter((job) => job.status === "assigned" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const doneJobsWorker = useMemo(
    () => jobs.filter((job) => job.status === "completed" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const workerJobsList = useMemo(() => {
    const byId = new Map<string, (typeof jobs)[number]>();
    for (const j of openJobsForWorker) byId.set(j.id, j);
    for (const j of awaitingFeeJobsWorker) byId.set(j.id, j);
    for (const j of assignedJobsWorker) byId.set(j.id, j);
    for (const j of doneJobsWorker) byId.set(j.id, j);
    return Array.from(byId.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [openJobsForWorker, awaitingFeeJobsWorker, assignedJobsWorker, doneJobsWorker, jobs]);

  const displayJobs = isWorkerPartnerView ? workerJobsList : customerJobs;

  const customerTabCounts = useMemo(
    () => ({
      all: customerJobs.length,
      open: customerJobs.filter((j) => j.status === "open").length,
      booked: customerJobs.filter(
        (j) =>
          j.status === "assigned" || j.status === "awaiting_partner_fee" || j.status === "completed",
      ).length,
    }),
    [customerJobs],
  );

  const workerTabCounts = useMemo(
    () => ({
      all: workerJobsList.length,
      open: workerJobsList.filter((j) => j.status === "open").length,
      booked: workerJobsList.filter(
        (j) =>
          j.status === "awaiting_partner_fee" ||
          j.status === "assigned" ||
          j.status === "completed",
      ).length,
    }),
    [workerJobsList],
  );

  const tabFilteredJobs = useMemo(() => {
    const base = isWorkerPartnerView ? workerJobsList : customerJobs;
    if (listTab === "all") return base;
    if (listTab === "open") return base.filter((j) => j.status === "open");
    return base.filter(
      (j) =>
        j.status === "awaiting_partner_fee" ||
        j.status === "assigned" ||
        j.status === "completed",
    );
  }, [isWorkerPartnerView, listTab, workerJobsList, customerJobs]);

  const openPosterChatForJob = useCallback(
    (job: MarketplaceJob) => {
      const pk = customerThreadKeyFromJob(job);
      navigateHomeToChatList(rootNavigation, pk ? { openPairKey: pk } : undefined);
    },
    [rootNavigation],
  );

  const openJobMapForJob = useCallback(
    (job: MarketplaceJob) => {
      const lat = job.lat;
      const lng = job.lng;
      if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
        const label =
          (localizeJobAddressDetail(job, locale) || localizeJobAddressLabel(job, locale) || job.city || "").trim() ||
          job.serviceTitle;
        openLocationInExternalMaps(lat, lng, label);
      } else {
        Alert.alert(t("common.castnow"), t("worker.orders.mapUnavailable"));
      }
    },
    [locale, t],
  );

  const onCustomerEditPost = useCallback(
    (post: MarketplaceJob) => {
      if (!canOpenBookingFlow(user)) {
        requestLogin();
        return;
      }
      if (!canCustomerEditOrDeleteJob(post, customerUid, customerName)) {
        Alert.alert(t("activity.editUnavailableTitle"), t("activity.editUnavailableBody"));
        return;
      }
      rootNavigation.navigate("Home", {
        screen: "BookingFlow",
        params: { editJobId: post.id },
      });
    },
    [customerName, customerUid, requestLogin, rootNavigation, t, user],
  );

  const onCustomerDeletePress = useCallback(
    (post: MarketplaceJob) => {
      if (!canCustomerEditOrDeleteJob(post, customerUid, customerName)) return;
      Alert.alert(t("activity.deletePostConfirmTitle"), t("activity.deletePostConfirmBody"), [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("activity.deletePost"),
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await deleteCastingJobOpen(post.id);
                setActiveJobId((cur) => (cur === post.id ? null : cur));
              } catch (e) {
                Alert.alert(t("activity.deletePostFailTitle"), formatErrorMessage(e));
              }
            })();
          },
        },
      ]);
    },
    [customerName, customerUid, deleteCastingJobOpen, t],
  );

  const myBidOnActiveJob = useMemo(() => {
    if (!activeJobId || !workerId) return undefined;
    return bids.find((b) => b.jobId === activeJobId && b.workerId === workerId);
  }, [activeJobId, bids, workerId]);

  const workerIntroRemountToken = `${activeJobId ?? ""}-${myBidOnActiveJob?.id ?? "new"}`;
  const workerIntroInitial = myBidOnActiveJob?.introMessage ?? "";

  useEffect(() => {
    if (!isWorkerPartnerView || !activeJobId) return;
    const mb = bids.find((b) => b.jobId === activeJobId && b.workerId === workerId);
    if (mb) {
      setWorkerQuote(Number(mb.quoteAmount).toLocaleString("vi-VN"));
    } else {
      setWorkerQuote("");
    }
  }, [isWorkerPartnerView, activeJobId, bids, workerId]);

  const activeJob = useMemo(() => jobs.find((job) => job.id === activeJobId) ?? null, [jobs, activeJobId]);

  useEffect(() => {
    if (!activeJob || activeJob.status !== "awaiting_partner_fee") return;
    const id = setInterval(() => setPartnerCancelWaitTick((x) => x + 1), 10000);
    return () => clearInterval(id);
  }, [activeJob?.id, activeJob?.status]);

  const onCustomerCancelPartnerSelection = useCallback(() => {
    if (!activeJob) return;
    Alert.alert(t("activity.cancelSelectionBidTitle"), t("activity.cancelSelectionBidBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("activity.cancelSelectionBidConfirm"),
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await customerCancelPartnerSelection(activeJob.id);
              setActiveWorkerId(null);
            } catch (e) {
              const raw = formatErrorMessage(e).toLowerCase();
              let msg = formatErrorMessage(e);
              if (raw.includes("cancel_partner_selection_too_soon")) {
                msg = t("activity.cancelSelectionBidErrTooSoon");
              } else if (raw.includes("partner_fee_already_paid")) {
                msg = t("activity.cancelSelectionBidErrFeePaid");
              }
              Alert.alert(t("common.error"), msg);
            }
          })();
        },
      },
    ]);
  }, [activeJob, customerCancelPartnerSelection, t]);

  const activeJobBids = useMemo(
    () =>
      bids
        .filter((bid) => bid.jobId === activeJobId)
        .sort((a, b) => a.quoteAmount - b.quoteAmount),
    [bids, activeJobId],
  );
  const lowestBidAmount = useMemo(
    () => (activeJobBids.length > 0 ? activeJobBids[0].quoteAmount : 0),
    [activeJobBids],
  );
  const activeMessages = useMemo(() => {
    if (isWorkerPartnerView && workerId && activeJob) {
      const threadKey = customerThreadKeyFromJob(activeJob);
      return messagesForWorkerPartnerThread(messages, jobs, bids, threadKey, workerId);
    }
    if (!isWorkerPartnerView && customerUid && activeWorkerId) {
      return messagesForCustomerWorkerThread(
        messages,
        jobs,
        bids,
        customerUid,
        customerName,
        activeWorkerId,
        user?.phoneNumber?.trim(),
      );
    }
    return messages.filter((msg) => {
      if (msg.jobId !== activeJobId) return false;
      if (isWorkerPartnerView && workerId) return msg.workerId === workerId;
      return !activeWorkerId || msg.workerId === activeWorkerId;
    });
  }, [
    messages,
    jobs,
    bids,
    activeJobId,
    activeWorkerId,
    isWorkerPartnerView,
    workerId,
    activeJob,
    customerUid,
    customerName,
    user?.phoneNumber,
  ]);

  const openPartnerPublicProfile = useCallback(
    (
      workerIdRaw: string,
      name: string,
      quote: number,
      bidId?: string,
      providerKind?: "model" | "photographer",
    ) => {
      const wid = normalizeWorkerProfileId(workerIdRaw);
      if (!isUuid(wid)) {
        Alert.alert(t("common.castnow"), t("activity.openPartnerProfileUnavailable"));
        return;
      }
      rootNavigation.navigate("Account", {
        screen: "PartnerPublicProfile",
        params: {
          workerId: wid,
          workerName: name,
          jobId: activeJobId ?? undefined,
          bidId,
          bidQuoteVnd: quote,
          providerKind,
        },
      });
    },
    [activeJobId, rootNavigation, t],
  );

  const openCustomerChatRoom = useCallback(
    (bidWorkerId: string) => {
      setActiveWorkerId(bidWorkerId);
      rootNavigation.navigate(
        "Home",
        {
          screen: "ChatRoom",
          params: { workerId: bidWorkerId },
        } as never,
      );
    },
    [rootNavigation],
  );

  const activeJobDisplayBudget = useMemo(() => {
    if (!activeJob) return 0;
    const inv = invoices.find((item) => item.jobId === activeJob.id);
    if (activeJob.budgetTotal != null && activeJob.budgetTotal > 0) return activeJob.budgetTotal;
    if (inv && inv.amount > 0) return inv.amount;
    return 0;
  }, [activeJob, invoices]);

  const activeJobNote = useMemo(() => {
    if (!activeJob) return undefined;
    return localizeJobNote(activeJob, locale);
  }, [activeJob, locale]);

  const openJobDialog = useCallback(
    (jobId: string) => {
      setActiveJobId(jobId);
      if (isWorkerPartnerView && workerId) {
        setActiveWorkerId(workerId);
      } else {
        const job = jobs.find((j) => j.id === jobId);
        if (job?.status === "awaiting_partner_fee" && job.selectedBidId) {
          const sb = bids.find((b) => b.id === job.selectedBidId);
          setActiveWorkerId(sb?.workerId ?? null);
        } else {
          const firstBid = bids.find((item) => item.jobId === jobId);
          setActiveWorkerId(firstBid?.workerId ?? null);
        }
      }
    },
    [isWorkerPartnerView, workerId, jobs, bids],
  );

  useEffect(() => {
    const openJobId = (tabActivityOpenJobId ?? route.params?.openJobId)?.trim();
    if (!openJobId) return;
    openJobDialog(openJobId);
    rootNavigation.setParams({ openJobId: undefined });
  }, [tabActivityOpenJobId, route.params?.openJobId, openJobDialog, rootNavigation]);

  const newCastingAlertBody = useCallback(
    (job: MarketplaceJob) =>
      t("worker.orders.newCastingAlertBody", {
        code: job.publicCode ?? "—",
        title: localizeJobServiceTitle(job, locale),
      }),
    [t, locale],
  );

  useAlertRecentOpenJobs(
    openJobsForWorker,
    isWorkerPartnerView && castingOnline,
    t("worker.orders.newCastingAlertTitle"),
    newCastingAlertBody,
    undefined,
    t("common.ok"),
  );

  const sendChatMessage = async () => {
    const text = activityDraftLiveRef.current.trim();
    if (!text) return;
    if (isWorkerPartnerView) {
      if (!workerId || !activeJob) return;
      const threadKey = customerThreadKeyFromJob(activeJob);
      const canonical = canonicalJobIdForWorkerPartner(jobs, bids, threadKey, workerId);
      if (!canonical) return;
      await sendMessage({
        jobId: canonical,
        workerId,
        senderRole: "worker",
        senderName: workerName,
        text,
      });
    } else {
      if (!activeWorkerId || !customerUid) return;
      const canonical = canonicalJobIdForCustomerWorker(
        jobs,
        bids,
        customerUid,
        customerName,
        activeWorkerId,
        user?.phoneNumber?.trim(),
      );
      if (!canonical) return;
      await sendMessage({
        jobId: canonical,
        workerId: activeWorkerId,
        senderRole: "customer",
        senderName: customerName,
        text,
      });
    }
    activityDraftLiveRef.current = "";
    activityDraftRef.current?.setNativeValue("");
    startTransition(() => bumpActivityDraftUi());
  };

  const submitWorkerBid = async () => {
    if (!workerId) {
      Alert.alert(t("common.castnow"), t("activity.worker.alertLogin"));
      return;
    }
    if (!activeJobId || !activeJob) return;
    const quote = Number((workerQuote || "").replace(/[^\d]/g, ""));
    if (!quote || quote <= 0) {
      Alert.alert(t("common.castnow"), t("activity.worker.alertPrice"));
      return;
    }
    const intro = (workerIntroRef.current?.getValue() ?? "").trim();
    if (intro.length < 10) {
      Alert.alert(t("activity.worker.alertIntroTitle"), t("activity.worker.alertIntroBody"));
      return;
    }
    try {
      await submitBid({
        jobId: activeJobId,
        workerId,
        workerName,
        workerCity,
        quoteAmount: quote,
        introMessage: intro,
      });
      Alert.alert(t("activity.worker.alertBidOkTitle"), t("activity.worker.alertBidOkBody"));
    } catch (e) {
      const raw = formatErrorMessage(e).toLowerCase();
      const msg = raw.includes("insufficient_bid_wallet")
        ? t("activity.worker.bidWalletInsufficient")
        : t("activity.worker.bidSubmitError");
      Alert.alert(t("common.error"), msg);
    }
  };

  const canSendChat = useMemo(
    () =>
      activityDraftLiveRef.current.trim().length > 0 &&
      (isWorkerPartnerView ? !!workerId : !!activeWorkerId),
    [activityDraftUiGen, isWorkerPartnerView, workerId, activeWorkerId],
  );

  const emptyListMessage = useMemo(() => {
    if (displayJobs.length > 0) return null;
    if (isWorkerPartnerView) return t("activity.worker.emptyList");
    if (isWorkerEnabled && mode === "customer") return t("activity.worker.switchModeHint");
    if (!isUuid(customerUid)) return t("activity.guestActivityHint");
    return t("activity.worker.emptyNoCastings");
  }, [customerUid, displayJobs.length, isWorkerPartnerView, isWorkerEnabled, mode, t]);

  const tabEmptyMessage = useMemo(() => {
    if (displayJobs.length === 0 || tabFilteredJobs.length > 0) return null;
    return t("activity.tabEmpty");
  }, [displayJobs.length, tabFilteredJobs.length, t]);

  const workerBidEligible =
    isWorkerPartnerView &&
    !!activeJob &&
    activeJob.status === "open" &&
    !(activeJob.assignedWorkerId && activeJob.assignedWorkerId !== workerId);

  const workerBidClosedOther =
    isWorkerPartnerView &&
    !!activeJob &&
    activeJob.status === "open" &&
    !!activeJob.assignedWorkerId &&
    activeJob.assignedWorkerId !== workerId;

  const workerIdForActions = normalizeWorkerProfileId(activeJob?.assignedWorkerId);
  const canLinkWorker =
    isUuid(customerUid) && isUuid(workerIdForActions) && isSupabaseConfigured;

  const onFavoriteWorker = () => {
    if (!canLinkWorker) {
      Alert.alert(t("common.castnow"), t("activity.favoriteNeedLogin"));
      return;
    }
    addCustomerFavoriteWorker(customerUid, workerIdForActions)
      .then(() => Alert.alert(t("activity.favoriteSavedTitle"), t("activity.favoriteSavedMsg")))
      .catch(() => Alert.alert(t("common.error"), t("activity.favoriteError")));
  };

  const onBlockWorker = () => {
    if (!canLinkWorker) {
      Alert.alert(t("common.castnow"), t("activity.blockNeedLogin"));
      return;
    }
    Alert.alert(
      t("activity.blockTitle"),
      t("activity.blockMsg"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("activity.blockConfirm"),
          style: "destructive",
          onPress: () => {
            addCustomerBlockedWorker(customerUid, workerIdForActions)
              .then(() => Alert.alert(t("activity.blockedTitle"), t("activity.blockedMsg")))
              .catch(() => Alert.alert(t("common.error"), t("activity.blockError")));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t("activity.title")}</Text>
            {!isWorkerPartnerView ? (
              <Text style={styles.subtitle}>{t("activity.subtitle")}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.activityTabStrip}>
          {(["all", "open", "booked"] as const).map((tab) => {
            const counts = isWorkerPartnerView ? workerTabCounts : customerTabCounts;
            const c = counts[tab];
            const active = listTab === tab;
            const label =
              tab === "all" ? t("activity.tabAll") : tab === "open" ? t("activity.tabOpen") : t("activity.tabBooked");
            return (
              <Pressable
                key={tab}
                style={[styles.activityTabBtn, active && styles.activityTabBtnActive]}
                onPress={() => setListTab(tab)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.activityTabCount, active && styles.activityTabCountActive]}>{c}</Text>
                <Text style={[styles.activityTabLabel, active && styles.activityTabLabelActive]} numberOfLines={2}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {displayJobs.length === 0 && emptyListMessage ? (
          <View style={styles.emptyHintBox}>
            <Text style={styles.emptyHintText}>{emptyListMessage}</Text>
          </View>
        ) : null}

        {displayJobs.length > 0 && tabEmptyMessage ? (
          <View style={styles.emptyHintBox}>
            <Text style={styles.emptyHintText}>{tabEmptyMessage}</Text>
          </View>
        ) : null}

        {displayJobs.length > 0
          ? tabFilteredJobs.map((post) => {
          const statusKey =
            post.status === "open" ||
            post.status === "awaiting_partner_fee" ||
            post.status === "assigned" ||
            post.status === "completed"
              ? post.status
              : "open";
          const status = statusMap[statusKey];
          const bidCount = bids.filter((item) => item.jobId === post.id).length;
          const myBidHere =
            isWorkerPartnerView && workerId
              ? bids.find((b) => b.jobId === post.id && b.workerId === workerId)
              : undefined;
          const bidCountLabel =
            isWorkerPartnerView && myBidHere
              ? t("activity.worker.bidCountOther", { count: Math.max(0, bidCount - 1) })
              : t("activity.bidCount", { count: bidCount });
          const invoice = invoices.find((item) => item.jobId === post.id);
          const displayBudget =
            post.budgetTotal != null && post.budgetTotal > 0
              ? post.budgetTotal
              : invoice && invoice.amount > 0
                ? invoice.amount
                : 0;
          const addrDetail = (localizeJobAddressDetail(post, locale) ?? "").trim();
          const addrLabel = (localizeJobAddressLabel(post, locale) || post.city || "").trim();
          const primaryAddress = addrDetail.length > 0 ? addrDetail : addrLabel;
          const scheduleCore =
            post.schedule && String(post.schedule).trim()
              ? String(post.schedule).trim()
              : formatJobPostedScheduleLine(post.createdAt);
          const scheduleLine = post.city?.trim()
            ? `${scheduleCore} · ${post.city.trim()}`
            : scheduleCore;
          const contactLine = [post.customerName?.trim(), post.customerPhone?.trim()]
            .filter(Boolean)
            .join(" — ");

          return (
            <View
              key={post.id}
              style={[styles.postCard, isWorkerPartnerView ? styles.postCardWorker : styles.postCardCustomer]}
            >
              {!isWorkerPartnerView ? (
                <View style={styles.posterIdentityRow}>
                  <View style={styles.posterAvatar}>
                    {user?.avatarUri ? (
                      <Image source={{ uri: user.avatarUri }} style={styles.posterAvatarImg} />
                    ) : (
                      <Text style={styles.posterAvatarText}>{workerInitials(customerName)}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.posterRoleLabel}>{t("activity.posterRoleLabel")}</Text>
                    <Text style={styles.posterName} numberOfLines={1}>
                      {customerName}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.posterIdentityRow}>
                  <View style={styles.posterAvatar}>
                    {post.customerAvatarUrl ? (
                      <Image source={{ uri: post.customerAvatarUrl }} style={styles.posterAvatarImg} />
                    ) : (
                      <Text style={styles.posterAvatarText}>{workerInitials(post.customerName)}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.posterRoleLabel}>{t("activity.worker.recruiterLabel")}</Text>
                    <Text style={styles.posterName} numberOfLines={1}>
                      {post.customerName}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.postTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.postTitle}>{localizeJobServiceTitle(post, locale)}</Text>
                  {post.publicCode ? (
                    <Text style={styles.postCode}>{t("activity.orderCode", { code: post.publicCode })}</Text>
                  ) : null}
                </View>
                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
              </View>

              {displayBudget > 0 ? (
                <View style={styles.infoRow}>
                  <Ionicons name="wallet-outline" size={16} color={bookingTheme.colors.primary} />
                  <Text style={styles.infoText}>
                    {t("activity.budgetPrefix")}
                    <Text style={styles.infoTextEmphasis}>{money(displayBudget)}</Text>
                  </Text>
                </View>
              ) : null}

              {primaryAddress.length > 0 ? (
                <View style={styles.infoRow}>
                  <Ionicons name="location-outline" size={16} color={bookingTheme.colors.primary} />
                  <Text style={styles.infoText} numberOfLines={3}>
                    {primaryAddress}
                  </Text>
                </View>
              ) : null}

              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={16} color={bookingTheme.colors.primary} />
                <Text style={styles.infoText} numberOfLines={2}>
                  {scheduleLine}
                </Text>
              </View>

              {contactLine.length > 0 ? (
                <View style={styles.infoRow}>
                  <Ionicons name="call-outline" size={16} color={bookingTheme.colors.primary} />
                  <Text style={styles.infoText} numberOfLines={2}>
                    {contactLine}
                  </Text>
                </View>
              ) : null}

              <View style={styles.infoRow}>
                <Ionicons name="pricetags-outline" size={16} color={bookingTheme.colors.primary} />
                <Text style={styles.infoText}>{bidCountLabel}</Text>
              </View>

              {!isWorkerPartnerView ? (
                <>
                  {canCustomerEditOrDeleteJob(post, customerUid, customerName) ? (
                    <View style={styles.cardActionsRow}>
                      <Pressable
                        style={styles.cardOutlineHalf}
                        onPress={() => onCustomerEditPost(post)}
                        accessibilityRole="button"
                      >
                        <Ionicons name="create-outline" size={18} color={bookingTheme.colors.primary} />
                        <Text style={styles.cardOutlineHalfText}>{t("activity.editPost")}</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.cardOutlineHalf, styles.cardOutlineHalfDanger]}
                        onPress={() => onCustomerDeletePress(post)}
                        accessibilityRole="button"
                      >
                        <Ionicons name="trash-outline" size={18} color="#B91C1C" />
                        <Text style={[styles.cardOutlineHalfText, styles.cardOutlineHalfTextDanger]}>
                          {t("activity.deletePost")}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                  <Pressable
                    style={styles.cardPrimaryFull}
                    onPress={() => openJobDialog(post.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t("activity.manageBidsCta")}
                  >
                    <Text style={styles.cardPrimaryFullText}>{t("activity.manageBidsCta")}</Text>
                    <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={styles.cardActionsRow}>
                    <Pressable
                      style={styles.cardOutlineHalf}
                      onPress={() => openPosterChatForJob(post)}
                      accessibilityRole="button"
                      accessibilityLabel={t("worker.orders.chatCustomer")}
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={18} color={bookingTheme.colors.primary} />
                      <Text style={styles.cardOutlineHalfText}>{t("worker.orders.chatCustomer")}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.cardOutlineHalf}
                      onPress={() => openJobMapForJob(post)}
                      accessibilityRole="button"
                      accessibilityLabel={t("worker.orders.openMap")}
                    >
                      <Ionicons name="map-outline" size={18} color={bookingTheme.colors.primary} />
                      <Text style={styles.cardOutlineHalfText}>{t("worker.orders.openMap")}</Text>
                    </Pressable>
                  </View>
                  <Pressable
                    style={styles.cardPrimaryFull}
                    onPress={() => openJobDialog(post.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t("worker.orders.manageBidCta")}
                  >
                    <Text style={styles.cardPrimaryFullText}>{t("worker.orders.manageBidCta")}</Text>
                    <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
                  </Pressable>
                </>
              )}
            </View>
          );
        })
          : null}
      </ScrollView>

      <Modal
        visible={!!activeJob && isActivityFocused}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveJobId(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setActiveJobId(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>
              {activeJob ? localizeJobServiceTitle(activeJob, locale) : ""}
            </Text>
            {activeJob?.publicCode ? (
              <Text style={styles.modalCode}>{t("activity.orderCode", { code: activeJob.publicCode })}</Text>
            ) : null}
            {!isWorkerPartnerView && activeJobBids.length > 0 ? (
              <Text style={styles.modalBidCount}>
                {t("activity.modalBidsCount", { count: activeJobBids.length })}
              </Text>
            ) : null}
            {!isWorkerPartnerView ? <Text style={styles.modalSub}>{t("activity.modalHint")}</Text> : null}
            {activeJobDisplayBudget > 0 ? (
              <Text style={styles.modalBudget}>
                {t("activity.budget", { amount: money(activeJobDisplayBudget) })}
              </Text>
            ) : null}

            {activeJobNote ? (
              <View style={styles.modalNoteSection}>
                <Text style={styles.modalNoteLabel}>{t("activity.extraRequirementsLabel")}</Text>
                <Text style={styles.modalNoteText}>{activeJobNote}</Text>
              </View>
            ) : null}

            {!isWorkerPartnerView && activeJob?.status === "awaiting_partner_fee" ? (
              <View style={styles.awaitingFeeBanner}>
                <Ionicons name="information-circle-outline" size={18} color="#B45309" />
                <Text style={styles.awaitingFeeBannerText}>{t("activity.customerAwaitingPartnerFee")}</Text>
              </View>
            ) : null}

            {isWorkerPartnerView ? (
              <>
                {activeJob ? (
                  <View style={styles.workerRecruiterRow}>
                    <Text style={styles.workerRecruiterText}>
                      <Text style={styles.workerRecruiterLabel}>{t("activity.worker.recruiterLabel")}: </Text>
                      <Text style={styles.workerRecruiterName}>{activeJob.customerName}</Text>
                    </Text>
                  </View>
                ) : null}
                {workerBidEligible ? (
                  <View style={styles.workerBidBox}>
                    <Text style={styles.workerFieldLabel}>{t("activity.worker.quoteLabel")}</Text>
                    <TextInput
                      value={workerQuote}
                      onChangeText={(x) => setWorkerQuote(formatQuoteInput(x))}
                      keyboardType="number-pad"
                      placeholder="80.000"
                      placeholderTextColor="#94A3B8"
                      style={styles.workerQuoteInput}
                    />
                    <Text style={[styles.workerFieldLabel, { marginTop: 10 }]}>
                      {t("activity.worker.introLabel")}
                    </Text>
                    <ImeSafeTextInput
                      ref={workerIntroRef}
                      remountToken={workerIntroRemountToken}
                      initialValue={workerIntroInitial}
                      placeholder={t("activity.worker.introPlaceholder")}
                      placeholderTextColor="#94A3B8"
                      multiline
                      style={styles.workerIntroInput}
                    />
                    <Pressable style={styles.workerSubmitBid} onPress={submitWorkerBid}>
                      <Text style={styles.workerSubmitBidText}>
                        {myBidOnActiveJob ? t("activity.worker.updateBid") : t("activity.worker.submitBid")}
                      </Text>
                    </Pressable>
                  </View>
                ) : workerBidClosedOther ? (
                  <View style={styles.bidEmptyBox}>
                    <Text style={styles.bidEmptySub}>{t("activity.worker.closedToOthers")}</Text>
                  </View>
                ) : myBidOnActiveJob ? (
                  <View style={styles.workerMyBidBanner}>
                    <Text style={styles.workerMyBidTitle}>{t("activity.worker.yourBidTitle")}</Text>
                    <Text style={styles.workerMyBidPrice}>{money(myBidOnActiveJob.quoteAmount)}</Text>
                  </View>
                ) : null}
              </>
            ) : activeJobBids.length === 0 ? (
              <View style={styles.bidEmptyBox}>
                <Ionicons name="hourglass-outline" size={22} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.bidEmptyTitle}>{t("activity.noBidsTitle")}</Text>
                <Text style={styles.bidEmptySub}>{t("activity.noBidsSub")}</Text>
              </View>
            ) : (
              <ScrollView
                style={styles.bidListVertical}
                contentContainerStyle={styles.bidListVerticalContent}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                {activeJobBids.map((bid, index) => {
                  const isActive = activeWorkerId === bid.workerId;
                  const isLowest =
                    bid.quoteAmount === lowestBidAmount && activeJobBids.length > 1;
                  const diffVsBudget =
                    activeJobDisplayBudget > 0
                      ? bid.quoteAmount - activeJobDisplayBudget
                      : 0;
                  const savings = diffVsBudget < 0 ? -diffVsBudget : 0;
                  const overrun = diffVsBudget > 0 ? diffVsBudget : 0;
                  return (
                    <View key={bid.id} style={[styles.bidCardV5, isActive && styles.bidCardV5Active]}>
                      {isLowest ? (
                        <View style={styles.bidBadgeLowest}>
                          <Ionicons name="flash" size={11} color="#065F46" />
                          <Text style={styles.bidBadgeLowestText}>{t("activity.lowestBid")}</Text>
                        </View>
                      ) : null}
                      <View style={styles.bidCardTopMain}>
                        {!isWorkerPartnerView ? (
                          <Pressable
                            style={styles.bidCardTopLeft}
                            onPress={() =>
                              openPartnerPublicProfile(
                                bid.workerId,
                                bid.workerName,
                                bid.quoteAmount,
                                bid.id,
                                activeJob?.providerType,
                              )
                            }
                            accessibilityRole="button"
                            accessibilityLabel={t("activity.viewPartnerProfile")}
                          >
                            <View style={styles.bidWorkerAvatar}>
                              {bid.workerAvatarUrl ? (
                                <Image source={{ uri: bid.workerAvatarUrl }} style={styles.bidWorkerAvatarImg} />
                              ) : (
                                <Text style={styles.bidWorkerAvatarText}>
                                  {workerInitials(bid.workerName)}
                                </Text>
                              )}
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.bidWorkerNameMain} numberOfLines={1}>
                                {bid.workerName}
                              </Text>
                              <Text style={styles.bidWorkerTapHint}>{t("activity.viewPartnerProfile")}</Text>
                            </View>
                          </Pressable>
                        ) : (
                          <View style={styles.bidCardTopLeft}>
                            <View style={styles.bidWorkerAvatar}>
                              {bid.workerAvatarUrl ? (
                                <Image source={{ uri: bid.workerAvatarUrl }} style={styles.bidWorkerAvatarImg} />
                              ) : (
                                <Text style={styles.bidWorkerAvatarText}>
                                  {workerInitials(bid.workerName)}
                                </Text>
                              )}
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.bidWorkerNameMain} numberOfLines={1}>
                                #{index + 1} · {bid.workerName}
                              </Text>
                            </View>
                          </View>
                        )}
                        <View style={styles.bidCardPriceCol}>
                          <Text style={styles.bidQuoteLabelSmall}>{t("activity.bidQuoteLabel")}</Text>
                          <Text style={styles.bidPriceV5}>{money(bid.quoteAmount)}</Text>
                        </View>
                      </View>

                      {activeJobDisplayBudget > 0 ? (
                        savings > 0 ? (
                          <Text style={[styles.bidDiff, styles.bidDiffSave]}>
                            {t("activity.savings", { amount: money(savings) })}
                          </Text>
                        ) : overrun > 0 ? (
                          <Text style={[styles.bidDiff, styles.bidDiffOver]}>
                            {t("activity.overBudget", { amount: money(overrun) })}
                          </Text>
                        ) : (
                          <Text style={[styles.bidDiff, styles.bidDiffEqual]}>
                            {t("activity.onBudget")}
                          </Text>
                        )
                      ) : null}

                      <Text style={styles.bidNoteLabel}>{t("activity.introLabel")}</Text>
                      <Text style={styles.bidNoteV5} numberOfLines={3}>
                        {bid.introMessage || t("activity.introEmpty")}
                      </Text>

                      {activeJob?.status === "assigned" || activeJob?.status === "completed" ? (
                        <Text
                          style={[
                            styles.bidOutcome,
                            bid.approved ? styles.bidOutcomeWin : styles.bidOutcomeLose,
                          ]}
                        >
                          {bid.approved ? t("activity.bidApproved") : t("activity.bidRejected")}
                        </Text>
                      ) : activeJob?.status === "awaiting_partner_fee" &&
                        activeJob.selectedBidId &&
                        bid.id === activeJob.selectedBidId ? (
                        <>
                          <Text style={[styles.bidOutcome, styles.bidOutcomePending]}>
                            {t("activity.bidPendingFee")}
                          </Text>
                          {!isWorkerPartnerView ? (
                            partnerPlatformFeeStillPendingOnBid(bid) ? (
                              <View style={styles.cancelSelectionBlock}>
                                {!canCustomerCancelPartnerSelectionNow(activeJob, partnerCancelWaitTick) ? (
                                  <Text style={styles.cancelSelectionHint}>
                                    {t("activity.cancelSelectionBidHint", {
                                      time: formatCountdownMmSs(
                                        msUntilCustomerCancelPartnerSelection(activeJob),
                                      ),
                                    })}
                                  </Text>
                                ) : null}
                                <Pressable
                                  style={[
                                    styles.cancelSelectionBtn,
                                    !canCustomerCancelPartnerSelectionNow(activeJob, partnerCancelWaitTick) &&
                                      styles.cancelSelectionBtnDisabled,
                                  ]}
                                  disabled={!canCustomerCancelPartnerSelectionNow(activeJob, partnerCancelWaitTick)}
                                  onPress={onCustomerCancelPartnerSelection}
                                  accessibilityRole="button"
                                  accessibilityLabel={t("activity.cancelSelectionBid")}
                                >
                                  <Text
                                    style={[
                                      styles.cancelSelectionBtnText,
                                      !canCustomerCancelPartnerSelectionNow(activeJob, partnerCancelWaitTick) &&
                                        styles.cancelSelectionBtnTextDisabled,
                                    ]}
                                  >
                                    {t("activity.cancelSelectionBid")}
                                  </Text>
                                </Pressable>
                              </View>
                            ) : (
                              <Text style={styles.cancelSelectionUnavailablePaid}>
                                {t("activity.cancelSelectionBidUnavailablePaid")}
                              </Text>
                            )
                          ) : null}
                        </>
                      ) : null}
                      {activeJob?.status === "open" && !isWorkerPartnerView ? (
                        <View style={styles.bidActionsRow}>
                          <Pressable
                            style={styles.bidMsgOutline}
                            onPress={() => openCustomerChatRoom(bid.workerId)}
                          >
                            <Ionicons
                              name="chatbubble-ellipses-outline"
                              size={18}
                              color={bookingTheme.colors.primary}
                            />
                            <Text style={styles.bidMsgOutlineText}>{t("activity.bidMessage")}</Text>
                          </Pressable>
                          <Pressable
                            style={styles.bidConfirmSolid}
                            onPress={async () => {
                              await approveWorkerBid(bid.jobId, bid.id);
                              setActiveWorkerId(bid.workerId);
                            }}
                          >
                            <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                            <Text style={styles.bidConfirmSolidText}>{t("activity.approveBid")}</Text>
                          </Pressable>
                        </View>
                      ) : activeJob?.status === "open" && isWorkerPartnerView ? (
                        <Pressable
                          style={styles.approveBtn}
                          onPress={() => setActiveWorkerId(bid.workerId)}
                        >
                          <Text style={styles.approveBtnText}>{t("activity.viewThread")}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            )}

            <ScrollView style={styles.chatList} contentContainerStyle={styles.chatListContent}>
              {activeMessages.map((item) => {
                const mine = isWorkerPartnerView
                  ? item.senderRole === "worker"
                  : item.senderRole === "customer";
                return (
                  <View key={item.id} style={[styles.msgWrap, mine && styles.msgWrapMine]}>
                    <View style={[styles.msgBubble, mine && styles.msgBubbleMine]}>
                      <Text style={[styles.msgText, mine && styles.msgTextMine]}>{item.text}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {!isWorkerPartnerView && activeJob?.status === "assigned" ? (
              <Pressable
                style={styles.completeJobBtn}
                onPress={() => {
                  if (!activeJob) return;
                  Alert.alert(t("activity.completeTitle"), t("activity.completeMsg"), [
                    { text: t("common.cancel"), style: "cancel" },
                    {
                      text: t("activity.confirm"),
                      onPress: () => completeJobAsCustomer(activeJob.id),
                    },
                  ]);
                }}
              >
                <Ionicons name="checkmark-done-outline" size={20} color="#FFFFFF" />
                <Text style={styles.completeJobBtnText}>{t("activity.completeBtn")}</Text>
              </Pressable>
            ) : null}

            {!isWorkerPartnerView && activeJob?.status === "completed" && activeJob.assignedWorkerName ? (
              <View style={styles.afterJobRow}>
                <Pressable style={styles.afterJobBtnFavorite} onPress={onFavoriteWorker}>
                  <Ionicons name="heart-outline" size={18} color={bookingTheme.colors.primary} />
                  <Text style={styles.afterJobBtnFavoriteText}>{t("activity.favoriteBtn")}</Text>
                </Pressable>
                <Pressable style={styles.afterJobBtnBlock} onPress={onBlockWorker}>
                  <Ionicons name="ban-outline" size={18} color="#B91C1C" />
                  <Text style={styles.afterJobBtnBlockText}>{t("activity.blockBtn")}</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.composer}>
              <ImeSafeTextInput
                ref={activityDraftRef}
                remountToken={`${activeJobId ?? ""}\u001f${activeWorkerId ?? ""}\u001f${isWorkerPartnerView ? "w" : "c"}`}
                initialValue=""
                onTyping={(text) => {
                  activityDraftLiveRef.current = text;
                  startTransition(() => bumpActivityDraftUi());
                }}
                placeholder={
                  isWorkerPartnerView ? t("activity.worker.chatPlaceholder") : t("activity.chatPlaceholder")
                }
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
              <Pressable
                style={[styles.sendBtn, !canSendChat && styles.sendBtnDisabled]}
                onPress={sendChatMessage}
                disabled={!canSendChat}
              >
                <Ionicons name="send" size={17} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  scrollView: {
    flex: 1,
    backgroundColor: bookingTheme.colors.background,
  },
  content: {
    flexGrow: 1,
    padding: bookingTheme.spacing.lg,
    paddingBottom: 120,
    backgroundColor: bookingTheme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  subtitle: {
    marginTop: 4,
    color: bookingTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  activityTabStrip: {
    flexDirection: "row",
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: 5,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.2)",
    gap: 4,
    ...bookingShadow,
  },
  activityTabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
  },
  activityTabBtnActive: {
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  activityTabCount: {
    fontSize: 17,
    fontWeight: "900",
    color: bookingTheme.colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  activityTabCountActive: {
    color: bookingTheme.colors.primary,
  },
  activityTabLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    textAlign: "center",
    lineHeight: 14,
  },
  activityTabLabelActive: {
    color: bookingTheme.colors.text,
  },
  cardActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  cardOutlineHalf: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.primary,
    backgroundColor: bookingTheme.colors.surface,
  },
  cardOutlineHalfDanger: {
    borderColor: "rgba(185, 28, 28, 0.45)",
    backgroundColor: "#FFFBEB",
  },
  cardOutlineHalfText: {
    fontSize: 12,
    fontWeight: "800",
    color: bookingTheme.colors.primary,
  },
  cardOutlineHalfTextDanger: {
    color: "#B91C1C",
  },
  cardPrimaryFull: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: bookingTheme.colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  cardPrimaryFullText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  postCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 14,
    ...bookingShadow,
  },
  postCardCustomer: {
    borderWidth: 1.5,
    borderColor: "rgba(99, 102, 241, 0.38)",
  },
  postCardWorker: {
    borderWidth: 1,
    borderColor: "rgba(124, 58, 237, 0.28)",
  },
  posterIdentityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: bookingTheme.colors.border,
  },
  posterAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: bookingTheme.colors.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  posterAvatarImg: { width: 44, height: 44, borderRadius: 22 },
  posterAvatarText: {
    color: bookingTheme.colors.primary,
    fontSize: 15,
    fontWeight: "900",
  },
  posterRoleLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  posterName: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: "900",
    color: bookingTheme.colors.text,
  },
  postTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  postTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  postCode: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "800",
    color: bookingTheme.colors.primary,
    letterSpacing: 0.6,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: bookingTheme.radius.pill,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
  },
  infoRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: bookingTheme.colors.textSecondary,
    fontWeight: "600",
  },
  infoTextEmphasis: {
    fontSize: 13,
    fontWeight: "900",
    color: bookingTheme.colors.primary,
    fontVariant: ["tabular-nums"],
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.26)",
  },
  modalBackdrop: { flex: 1 },
  modalSheet: {
    maxHeight: "88%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
  },
  modalHandle: {
    alignSelf: "center",
    width: 52,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#D1D5DB",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  modalCode: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: "800",
    color: bookingTheme.colors.primary,
    letterSpacing: 0.5,
  },
  modalBidCount: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  modalSub: {
    marginTop: 4,
    color: bookingTheme.colors.textSecondary,
    fontSize: 12,
  },
  modalBudget: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  modalNoteSection: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
  },
  modalNoteLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: bookingTheme.colors.textSecondary,
    marginBottom: 6,
  },
  modalNoteText: {
    fontSize: 13,
    lineHeight: 19,
    color: bookingTheme.colors.text,
    fontWeight: "600",
  },
  awaitingFeeBanner: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "rgba(180, 83, 9, 0.25)",
  },
  awaitingFeeBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    color: "#92400E",
  },
  bidRow: {
    marginTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  bidListVertical: {
    marginTop: 12,
    maxHeight: 440,
  },
  bidListVerticalContent: {
    gap: 12,
    paddingBottom: 8,
  },
  bidCardV5: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(99, 102, 241, 0.35)",
    backgroundColor: "#F8FAFF",
    padding: 14,
    position: "relative",
  },
  bidCardV5Active: {
    borderColor: bookingTheme.colors.primary,
    backgroundColor: "#EEF2FF",
  },
  bidCardHeaderTap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 2,
  },
  bidCardTopMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  bidCardTopLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
    paddingVertical: 2,
  },
  bidCardPriceCol: {
    alignItems: "flex-end",
    paddingLeft: 6,
    minWidth: 96,
  },
  bidWorkerNameMain: {
    fontSize: 16,
    fontWeight: "900",
    color: bookingTheme.colors.text,
  },
  bidWorkerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  bidWorkerAvatarImg: { width: 46, height: 46, borderRadius: 23 },
  bidWorkerAvatarText: {
    fontSize: 15,
    fontWeight: "900",
    color: bookingTheme.colors.primary,
  },
  bidWorkerV5: {
    fontSize: 14,
    fontWeight: "900",
    color: bookingTheme.colors.text,
  },
  bidWorkerTapHint: {
    marginTop: 3,
    fontSize: 10,
    fontWeight: "600",
    color: bookingTheme.colors.textSecondary,
  },
  bidPriceRow: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  bidQuoteLabelSmall: {
    fontSize: 11,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    textAlign: "right",
  },
  bidPriceV5: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: "900",
    color: bookingTheme.colors.success,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  bidNoteV5: {
    marginTop: 2,
    color: bookingTheme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  bidActionsRow: {
    marginTop: 12,
    flexDirection: "row",
    gap: 10,
  },
  bidMsgOutline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.primary,
    backgroundColor: "#FFFFFF",
  },
  bidMsgOutlineText: {
    fontWeight: "800",
    fontSize: 13,
    color: bookingTheme.colors.primary,
  },
  bidConfirmSolid: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: bookingTheme.colors.primary,
  },
  bidConfirmSolidText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13,
  },
  bidEmptyBox: {
    marginTop: 14,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    gap: 4,
  },
  bidEmptyTitle: {
    color: bookingTheme.colors.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 2,
  },
  bidEmptySub: {
    color: bookingTheme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  bidCard: {
    width: 210,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    backgroundColor: "#FFFFFF",
    padding: 12,
    position: "relative",
  },
  bidCardActive: {
    borderColor: bookingTheme.colors.primary,
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  bidBadgeLowest: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#D1FAE5",
  },
  bidBadgeLowestText: {
    color: "#065F46",
    fontSize: 10,
    fontWeight: "800",
  },
  bidWorkerTapRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 56,
  },
  bidWorker: {
    fontSize: 13,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  bidWorkerInRow: {
    flex: 1,
    minWidth: 0,
  },
  bidWorkerPadded: {
    paddingRight: 56,
  },
  bidPrice: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: "900",
    color: bookingTheme.colors.primary,
  },
  bidDiff: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "800",
  },
  bidDiffSave: { color: "#047857" },
  bidDiffOver: { color: "#B91C1C" },
  bidDiffEqual: { color: bookingTheme.colors.textSecondary },
  bidNoteLabel: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  bidNote: {
    marginTop: 2,
    color: bookingTheme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    minHeight: 50,
  },
  bidOutcome: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
  },
  bidOutcomeWin: {
    color: bookingTheme.colors.success,
  },
  bidOutcomeLose: {
    color: bookingTheme.colors.textSecondary,
  },
  bidOutcomePending: {
    color: "#B45309",
  },
  cancelSelectionBlock: {
    marginTop: 10,
    gap: 6,
  },
  cancelSelectionHint: {
    fontSize: 11,
    fontWeight: "600",
    color: bookingTheme.colors.textSecondary,
    lineHeight: 15,
  },
  cancelSelectionBtn: {
    alignSelf: "flex-start",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#B91C1C",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
  },
  cancelSelectionBtnDisabled: {
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
  },
  cancelSelectionBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#B91C1C",
  },
  cancelSelectionBtnTextDisabled: {
    color: "#F87171",
  },
  cancelSelectionUnavailablePaid: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    lineHeight: 15,
  },
  approveBtn: {
    marginTop: 8,
    minHeight: 34,
    borderRadius: 10,
    backgroundColor: bookingTheme.colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  approveBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  chatList: {
    marginTop: 8,
    flex: 1,
    maxHeight: 220,
  },
  chatListContent: {
    paddingVertical: 6,
    gap: 8,
  },
  msgWrap: { alignItems: "flex-start" },
  msgWrapMine: { alignItems: "flex-end" },
  msgBubble: {
    maxWidth: "84%",
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  msgBubbleMine: {
    backgroundColor: bookingTheme.colors.primary,
  },
  msgText: {
    color: "#0F172A",
    fontSize: 13,
    lineHeight: 18,
  },
  msgTextMine: {
    color: "#FFFFFF",
  },
  completeJobBtn: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: bookingTheme.colors.success,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  completeJobBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  afterJobRow: {
    marginTop: 10,
    flexDirection: "row",
    gap: 10,
  },
  afterJobBtnFavorite: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1,
    borderColor: bookingTheme.colors.primary,
    paddingVertical: 10,
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  afterJobBtnFavoriteText: {
    color: bookingTheme.colors.primary,
    fontWeight: "800",
    fontSize: 13,
  },
  afterJobBtnBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1,
    borderColor: "rgba(185, 28, 28, 0.35)",
    paddingVertical: 10,
    backgroundColor: "#FEF2F2",
  },
  afterJobBtnBlockText: {
    color: "#B91C1C",
    fontWeight: "800",
    fontSize: 13,
  },
  composer: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#EAF0F6",
    paddingTop: 10,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 12,
    fontSize: 13,
    color: "#0F172A",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: bookingTheme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  emptyHintBox: {
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  emptyHintText: {
    fontSize: 14,
    lineHeight: 21,
    color: bookingTheme.colors.textSecondary,
    textAlign: "center",
  },
  workerRecruiterRow: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
  },
  workerRecruiterText: {
    fontSize: 14,
    lineHeight: 20,
  },
  workerRecruiterLabel: {
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
  },
  workerRecruiterName: {
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  workerBidBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    backgroundColor: "#FAFBFC",
  },
  workerFieldLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  workerQuoteInput: {
    marginTop: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: "700",
    color: bookingTheme.colors.text,
  },
  workerIntroInput: {
    marginTop: 8,
    minHeight: 88,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: bookingTheme.colors.text,
    textAlignVertical: "top",
  },
  workerSubmitBid: {
    marginTop: 12,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.primary,
    paddingVertical: 12,
    alignItems: "center",
  },
  workerSubmitBidText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  workerMyBidBanner: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: bookingTheme.colors.primaryTint,
    borderWidth: 1,
    borderColor: bookingTheme.colors.primary,
  },
  workerMyBidTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: bookingTheme.colors.textSecondary,
  },
  workerMyBidPrice: {
    marginTop: 4,
    fontSize: 20,
    fontWeight: "900",
    color: bookingTheme.colors.primary,
  },
});

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useIsFocused, useNavigation, useRoute } from "@react-navigation/native";

import type { WorkerStackNavigationProp, WorkerStackRouteProp } from "../../navigation/workerStackTypes";

import { useLocale } from "../../contexts/LocaleContext";
import { useAppMode } from "../../contexts/AppModeContext";
import {
  localizeJobAddressDetail,
  localizeJobAddressLabel,
  localizeJobNote,
  localizeJobServiceTitle,
} from "../../lib/localizeJobContent";
import { formatErrorMessage } from "../../lib/formatErrorMessage";
import {
  MARKETPLACE_PARTNER_ACCEPT_GATE_VND,
  marketplaceBidAppFeeVnd,
} from "../../lib/marketplacePartnerFee";
import { useMarketplace, type MarketplaceJob } from "../../contexts/MarketplaceContext";
import { navigateHomeToChatList } from "../../lib/navigateHomeTab";
import { customerThreadKeyFromJob } from "../../lib/marketplacePairChat";
import { useWorkerAnyCustomerUnread } from "../../contexts/WorkerChatReadContext";
import { useWorkerCastingPrefs } from "../../hooks/useWorkerCastingPrefs";
import { useWorkerCastingOnline } from "../../hooks/useWorkerCastingOnline";
import { filterOpenCastingJobsForWorker } from "../../lib/workerPartnerPrefs";
import {
  partnerNotificationRoleLabel,
  workerIncomingJobHeadline,
} from "../../lib/castingPartnerLabel";
import { vnMetroCenterFromCityLabel } from "../../lib/vnCityMatch";
import { openLocationInExternalMaps } from "../../lib/openExternalMap";
import { useUser } from "../../contexts/UserContext";
import { useCustomerIdsBlockingWorker } from "../../hooks/useCustomerIdsBlockingWorker";
import { getCustomerWalletSummary, updateWorkerLiveLocation } from "../../lib/supabaseService";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

function initialsFromName(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  const a = p[0][0] ?? "?";
  const b = p[p.length - 1][0] ?? "?";
  return `${a}${b}`.toUpperCase();
}

/** DD/MM/YYYY · HH:mm — dùng khi tin không có chuỗi lịch từ khách. */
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

const CITY_CENTER: Record<string, { lat: number; lng: number }> = {
  "Hà Nội": { lat: 21.0278, lng: 105.8342 },
  "TP.HCM": { lat: 10.7769, lng: 106.7009 },
  "Đà Nẵng": { lat: 16.0471, lng: 108.2068 },
};

type Tab = "new" | "assigned" | "done";

/** Tin casting mở trong cửa sổ thời gian này sẽ hiện popup chào giá (phút). */
const INCOMING_CASTING_WINDOW_MIN = 45;

type IncomingStep = "preview" | "bid" | "postBid";

export default function WorkerOrdersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerOrders">>();
  const route = useRoute<WorkerStackRouteProp<"WorkerOrders">>();
  /** Tránh `Modal` tin mới (native layer) vẫn hiện khi đã chuyển sang tab khác (vd. Tài khoản). */
  const isOrdersScreenFocused = useIsFocused();
  const { t, locale } = useLocale();
  const { setMode } = useAppMode();
  const { user } = useUser();
  const workerId = user?.authUid ?? "";

  const tabs: { id: Tab; label: string }[] = useMemo(
    () => [
      { id: "new", label: t("worker.orders.tabNew") },
      { id: "assigned", label: t("worker.orders.tabAssigned") },
      { id: "done", label: t("worker.orders.tabDone") },
    ],
    [t],
  );
  const { jobs, bids, submitBid, workerConfirmSelectionFee, workerDeclineSelection, refreshMarketplaceRemote } =
    useMarketplace();
  const blockedCustomerIds = useCustomerIdsBlockingWorker(user?.authUid);
  const castingPrefs = useWorkerCastingPrefs();
  const { online, setOnline } = useWorkerCastingOnline();
  const [activeTab, setActiveTab] = useState<Tab>("new");
  const [quoteMap, setQuoteMap] = useState<Record<string, string>>({});
  const [introMap, setIntroMap] = useState<Record<string, string>>({});
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);

  useEffect(() => {
    setExpandedJobId(null);
  }, [activeTab]);

  const loadWallet = useCallback(async () => {
    const uid = user?.authUid?.trim();
    if (!uid || !isSupabaseConfigured) {
      setWalletBalance(0);
      return;
    }
    try {
      const s = await getCustomerWalletSummary(uid);
      setWalletBalance(s.availableBalance);
    } catch {
      setWalletBalance(0);
    }
  }, [user?.authUid]);

  const jobsRef = React.useRef(jobs);
  const bidsRef = React.useRef(bids);
  const workerIdRef = React.useRef(workerId);
  jobsRef.current = jobs;
  bidsRef.current = bids;
  workerIdRef.current = workerId;

  const marketplacePullAtRef = React.useRef(0);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const run = async () => {
        await loadWallet();
        const now = Date.now();
        if (now - marketplacePullAtRef.current >= 2000) {
          marketplacePullAtRef.current = now;
          await refreshMarketplaceRemote();
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
        if (cancelled) return;

        const wid = workerIdRef.current;
        const awaiting = jobsRef.current.filter(
          (j) =>
            j.status === "awaiting_partner_fee" &&
            !!j.selectedBidId &&
            bidsRef.current.some((b) => b.id === j.selectedBidId && b.workerId === wid),
        );
        let feeConfirmed = false;
        for (const job of awaiting) {
          if (cancelled) break;
          try {
            await workerConfirmSelectionFee(job.id);
            feeConfirmed = true;
          } catch {
            // Ví chưa đủ / chưa qua ngưỡng — giữ awaiting_partner_fee
          }
        }
        if (feeConfirmed && !cancelled) {
          await loadWallet();
          await refreshMarketplaceRemote();
          Alert.alert(t("worker.orders.feeConfirmOkTitle"), t("worker.orders.feeConfirmOkBody"));
        }

        const fid = route.params?.focusJobId;
        if (fid && !cancelled) {
          setActiveTab("new");
          setExpandedJobId(fid);
          navigation.setParams({ focusJobId: undefined });
        }
      };
      void run();
      return () => {
        cancelled = true;
      };
    }, [loadWallet, refreshMarketplaceRemote, route.params?.focusJobId, navigation, workerConfirmSelectionFee, t]),
  );

  const partnerPaidCastingCount = user?.partnerCastingInvoicesCount ?? 0;
  const workerName = user?.displayName?.trim() || t("worker.common.castnowPartner");
  const workerCity = user?.workingCity?.trim() || user?.selectedCity?.trim() || "Hà Nội";
  const workerGeo = vnMetroCenterFromCityLabel(workerCity) ?? CITY_CENTER[workerCity];

  useEffect(() => {
    if (!user?.authUid || !workerGeo || !online) return;
    updateWorkerLiveLocation({
      workerId: user.authUid,
      city: workerCity,
      lat: workerGeo.lat,
      lng: workerGeo.lng,
    }).catch(() => {});
  }, [user?.authUid, workerCity, workerGeo, online]);

  const openJobs = useMemo(
    () =>
      filterOpenCastingJobsForWorker(jobs, {
        blockedCustomerIds,
        workerCity,
        online,
        savedWeeklySchedule: castingPrefs.weeklySchedule,
        savedServiceArea: castingPrefs.serviceArea,
      }),
    [jobs, blockedCustomerIds, workerCity, online, castingPrefs.weeklySchedule, castingPrefs.serviceArea],
  );

  const myBidForJob = useCallback(
    (jobId: string) => bids.find((b) => b.jobId === jobId && b.workerId === workerId),
    [bids, workerId],
  );

  const sentTabJobs = useMemo(
    () => openJobs.filter((job) => myBidForJob(job.id)),
    [openJobs, myBidForJob],
  );

  const inboxForOffer = useMemo(
    () => openJobs.filter((job) => !myBidForJob(job.id)),
    [openJobs, myBidForJob],
  );

  const dismissedIncomingPreviewRef = React.useRef<Set<string>>(new Set());
  const [incomingModalJob, setIncomingModalJob] = useState<MarketplaceJob | null>(null);
  const [incomingStep, setIncomingStep] = useState<IncomingStep>("preview");
  const [incomingSubmitting, setIncomingSubmitting] = useState(false);

  const dismissIncomingJob = useCallback((jobId: string) => {
    dismissedIncomingPreviewRef.current.add(jobId);
    setIncomingModalJob(null);
    setIncomingStep("preview");
  }, []);

  useEffect(() => {
    if (!online || incomingModalJob != null) return;
    const now = Date.now();
    const windowMs = INCOMING_CASTING_WINDOW_MIN * 60 * 1000;
    const sorted = [...inboxForOffer].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    for (const job of sorted) {
      if (dismissedIncomingPreviewRef.current.has(job.id)) continue;
      const age = now - new Date(job.createdAt).getTime();
      if (age < 0 || age > windowMs) continue;
      setIncomingModalJob(job);
      setIncomingStep("preview");
      return;
    }
  }, [online, incomingModalJob, inboxForOffer]);

  useEffect(() => {
    if (!incomingModalJob) return;
    const stillOpen = openJobs.some((j) => j.id === incomingModalJob.id);
    if (!stillOpen) {
      setIncomingModalJob(null);
      setIncomingStep("preview");
    }
  }, [openJobs, incomingModalJob]);

  const handleIncomingRequestClose = useCallback(() => {
    if (!incomingModalJob) return;
    if (incomingStep === "postBid") {
      setIncomingModalJob(null);
      setIncomingStep("preview");
      setActiveTab("new");
      return;
    }
    if (incomingStep === "bid") {
      setIncomingStep("preview");
      return;
    }
    dismissIncomingJob(incomingModalJob.id);
  }, [incomingModalJob, incomingStep, dismissIncomingJob]);

  const closeIncomingPostBidNoChat = useCallback(() => {
    setIncomingModalJob(null);
    setIncomingStep("preview");
    setActiveTab("new");
  }, []);

  const openIncomingJobChat = useCallback(() => {
    const job = incomingModalJob;
    if (!job?.id) return;
    setIncomingModalJob(null);
    setIncomingStep("preview");
    setActiveTab("new");
    const pk = customerThreadKeyFromJob(job);
    navigateHomeToChatList(navigation, { openPairKey: pk });
  }, [incomingModalJob, navigation]);

  const assignedJobs = useMemo(
    () => jobs.filter((job) => job.status === "assigned" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const awaitingFeeJobs = useMemo(
    () =>
      jobs.filter((job) => {
        if (job.status !== "awaiting_partner_fee" || !job.selectedBidId) return false;
        const mb = bids.find((b) => b.jobId === job.id && b.workerId === workerId);
        return mb?.id === job.selectedBidId;
      }),
    [bids, jobs, workerId],
  );

  const assignedTabJobs = useMemo(() => {
    const byId = new Map<string, (typeof jobs)[number]>();
    for (const j of awaitingFeeJobs) byId.set(j.id, j);
    for (const j of assignedJobs) byId.set(j.id, j);
    return Array.from(byId.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [assignedJobs, awaitingFeeJobs]);

  const doneJobs = useMemo(
    () => jobs.filter((job) => job.status === "completed" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const visibleJobs =
    activeTab === "new" ? sentTabJobs : activeTab === "assigned" ? assignedTabJobs : doneJobs;

  const bidCountForJob = (jobId: string) => bids.filter((b) => b.jobId === jobId).length;
  const lowestAnyBidOnJob = (jobId: string): number | null => {
    const jb = bids.filter((b) => b.jobId === jobId);
    if (jb.length === 0) return null;
    return Math.min(...jb.map((b) => b.quoteAmount));
  };
  /** Trả về giá thấp nhất hiện tại (loại bid của chính worker này) — null nếu chưa có. */
  const lowestRivalBid = (jobId: string): number | null => {
    const rivals = bids.filter((b) => b.jobId === jobId && b.workerId !== workerId);
    if (rivals.length === 0) return null;
    return Math.min(...rivals.map((b) => b.quoteAmount));
  };

  const quickSuggestAmounts = (job: MarketplaceJob): number[] => {
    const jobId = job.id;
    const budget = job.budgetTotal && job.budgetTotal > 0 ? job.budgetTotal : null;
    const rivalLow = lowestRivalBid(jobId);
    const out: number[] = [];
    const pushUnique = (n: number) => {
      const r = Math.round(n / 10000) * 10000;
      if (r >= 50000 && !out.includes(r)) out.push(r);
    };
    if (budget) {
      pushUnique(budget * 0.92);
      pushUnique(budget * 0.88);
      pushUnique(budget * 0.85);
    }
    if (rivalLow != null) {
      pushUnique(Math.max(50000, rivalLow - 10_000));
      pushUnique(rivalLow);
    }
    return out.sort((a, b) => a - b).slice(0, 5);
  };

  /** Định dạng số nhập với dấu phân tách hàng nghìn (giữ giá trị string trong state). */
  const formatQuoteInput = (raw: string): string => {
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) return "";
    return Number(digits).toLocaleString("vi-VN");
  };

  const sendBid = async (jobId: string, jobBudget?: number, fromIncomingModal?: boolean) => {
    if (!workerId) {
      Alert.alert(t("worker.common.partner"), t("worker.orders.alertLoginBody"));
      return;
    }
    const quote = Number((quoteMap[jobId] || "").replace(/[^\d]/g, ""));
    if (!quote || quote <= 0) {
      Alert.alert(t("worker.common.partner"), t("worker.orders.alertInvalidPrice"));
      return;
    }
    const intro = introMap[jobId]?.trim() ?? "";
    if (intro.length < 10) {
      Alert.alert(
        t("worker.orders.alertIntroShortTitle"),
        t("worker.orders.alertIntroShortBody"),
      );
      return;
    }
    if (jobBudget && jobBudget > 0 && quote > jobBudget * 1.5) {
      Alert.alert(
        t("worker.orders.alertOverBudgetTitle"),
        t("worker.orders.alertOverBudgetBody", {
          budget: formatVnd(jobBudget),
          quote: formatVnd(quote),
        }),
        [
          { text: t("worker.orders.alertEdit"), style: "cancel" },
          {
            text: t("worker.orders.alertSendAnyway"),
            onPress: () => void doSubmit(jobId, quote, intro, { fromIncomingModal }),
          },
        ],
      );
      return;
    }
    await doSubmit(jobId, quote, intro, { fromIncomingModal });
  };

  const doSubmit = async (
    jobId: string,
    quote: number,
    intro: string,
    opts?: { fromIncomingModal?: boolean },
  ) => {
    const fromModal = Boolean(opts?.fromIncomingModal);
    try {
      if (fromModal) setIncomingSubmitting(true);
      await submitBid({
        jobId,
        workerId,
        workerName,
        workerCity,
        quoteAmount: quote,
        introMessage: intro,
      });
      if (fromModal) {
        setIncomingStep("postBid");
      } else {
        Alert.alert(t("worker.orders.alertSuccessTitle"), t("worker.orders.alertSuccessBody"));
        setExpandedJobId(null);
      }
    } catch (e) {
      const raw = formatErrorMessage(e).toLowerCase();
      let msg = formatErrorMessage(e);
      if (raw.includes("insufficient_bid_wallet")) msg = t("worker.orders.feeErrBidWallet");
      Alert.alert(t("worker.common.partner"), msg);
    } finally {
      if (fromModal) setIncomingSubmitting(false);
    }
  };

  const openTopUp = () => {
    navigation.navigate("CastNowWalletTopUp", { availableBalance: walletBalance });
  };

  const onDeclineSelection = (jobId: string) => {
    Alert.alert(t("worker.orders.feeDeclineTitle"), t("worker.orders.feeDeclineBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("worker.orders.feeDecline"),
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await workerDeclineSelection(jobId);
            } catch (e) {
              Alert.alert(t("common.error"), formatErrorMessage(e));
            }
          })();
        },
      },
    ]);
  };

  const openWorkerJobChat = useCallback(
    (jobId: string) => {
      const job = jobs.find((j) => j.id === jobId);
      const pk = job ? customerThreadKeyFromJob(job) : "";
      if (pk) {
        navigateHomeToChatList(navigation, { openPairKey: pk });
      } else {
        navigateHomeToChatList(navigation);
      }
    },
    [navigation, jobs],
  );

  const openJobOnMap = useCallback(
    (job: MarketplaceJob) => {
      const lat = job.lat;
      const lng = job.lng;
      if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
        const label =
          (localizeJobAddressDetail(job, locale) || localizeJobAddressLabel(job, locale) || job.city || "").trim() ||
          job.serviceTitle;
        openLocationInExternalMaps(lat, lng, label);
      } else {
        Alert.alert(t("worker.common.partner"), t("worker.orders.mapUnavailable"));
      }
    },
    [locale, t],
  );

  const incomingJobSummaryRows = (job: MarketplaceJob) => {
    const addrLabel = (localizeJobAddressLabel(job, locale) || job.city || "").trim();
    const addrDetailRaw = (localizeJobAddressDetail(job, locale) ?? "").trim();
    const primaryAddr = addrDetailRaw.length > 0 ? addrDetailRaw : addrLabel;
    const jobNote = localizeJobNote(job, locale);
    const lookingForLabel =
      job.providerType === "photographer"
        ? t("worker.orders.lookingForPhotographer")
        : job.providerType === "model"
          ? t("worker.orders.lookingForModel")
          : "";
    return (
      <View style={styles.incomingSummary}>
        <View style={styles.incomingSummaryRow}>
          <View style={styles.incomingIconCircle}>
            <Ionicons name="person-outline" size={16} color={C.primaryDeep} />
          </View>
          <View style={styles.incomingSummaryTextCol}>
            <Text style={styles.incomingRowMeta}>{t("worker.orders.incomingSummaryPoster")}</Text>
            <Text style={styles.incomingRowEmphasis}>{job.customerName}</Text>
          </View>
        </View>
        {primaryAddr.length > 0 ? (
          <View style={styles.incomingSummaryRow}>
            <View style={styles.incomingIconCircle}>
              <Ionicons
                name={addrDetailRaw.length > 0 ? "navigate-outline" : "location-outline"}
                size={16}
                color={C.primaryDeep}
              />
            </View>
            <View style={styles.incomingSummaryTextCol}>
              <Text style={styles.incomingRowMeta}>{t("worker.orders.incomingSummaryLocation")}</Text>
              <Text
                style={addrDetailRaw.length > 0 ? styles.incomingRowAddress : styles.incomingRowEmphasis}
                numberOfLines={4}
              >
                {primaryAddr}
              </Text>
            </View>
          </View>
        ) : null}
        <View style={styles.incomingSummaryRow}>
          <View style={styles.incomingIconCircle}>
            <Ionicons name="time-outline" size={16} color={C.primaryDeep} />
          </View>
          <View style={styles.incomingSummaryTextCol}>
            <Text style={styles.incomingRowMeta}>{t("worker.orders.incomingSummarySchedule")}</Text>
            <Text style={styles.incomingRowEmphasis}>{job.schedule}</Text>
          </View>
        </View>
        {job.budgetTotal != null && job.budgetTotal > 0 ? (
          <View style={styles.incomingSummaryRow}>
            <View style={styles.incomingIconCircle}>
              <Ionicons name="wallet-outline" size={16} color={C.primaryDeep} />
            </View>
            <View style={styles.incomingSummaryTextCol}>
              <Text style={styles.incomingRowMeta}>{t("worker.orders.incomingSummaryBudget")}</Text>
              <Text style={styles.incomingRowEmphasis}>
                {t("worker.orders.cardBudget", { amount: formatVnd(job.budgetTotal) })}
              </Text>
            </View>
          </View>
        ) : null}
        {lookingForLabel ? (
          <View style={styles.incomingSummaryRow}>
            <View style={styles.incomingIconCircle}>
              <Ionicons name="people-outline" size={16} color={C.primaryDeep} />
            </View>
            <View style={styles.incomingSummaryTextCol}>
              <Text style={styles.incomingRowMeta}>{t("worker.orders.incomingSummaryRole")}</Text>
              <Text style={styles.incomingRowEmphasis}>{lookingForLabel}</Text>
            </View>
          </View>
        ) : null}
        {jobNote ? (
          <View style={[styles.incomingSummaryRow, styles.incomingRowTop]}>
            <View style={styles.incomingIconCircle}>
              <Ionicons name="document-text-outline" size={16} color={C.primaryDeep} />
            </View>
            <View style={styles.incomingSummaryTextCol}>
              <Text style={styles.incomingNoteHead}>{t("worker.orders.cardNoteHeading")}</Text>
              <Text style={styles.incomingNoteBody} numberOfLines={4}>
                {jobNote}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  const incomingPreviewCard = (job: MarketplaceJob) => {
    const addrLabel = (localizeJobAddressLabel(job, locale) || job.city || "").trim();
    const addrDetailRaw = (localizeJobAddressDetail(job, locale) ?? "").trim();
    const primaryAddr = addrDetailRaw.length > 0 ? addrDetailRaw : addrLabel;
    const scheduleText =
      (job.schedule && String(job.schedule).trim()) || formatJobPostedScheduleLine(job.createdAt);
    const jobNote = localizeJobNote(job, locale);
    const extraNote = (jobNote ?? "").trim();
    const categoryRaw = (job.serviceCategory ?? "").trim();
    const recruitRole = partnerNotificationRoleLabel(locale, job.providerType);
    return (
      <View style={styles.incomingPreviewInner}>
        <View style={styles.incomingPreviewUserRow}>
          <View style={styles.incomingPreviewAvatar}>
            {job.customerAvatarUrl ? (
              <Image source={{ uri: job.customerAvatarUrl }} style={styles.incomingPreviewAvatarImg} />
            ) : (
              <Text style={styles.incomingPreviewAvatarText}>{initialsFromName(job.customerName)}</Text>
            )}
          </View>
          <View style={styles.incomingPreviewUserCol}>
            <Text style={styles.incomingPreviewName} numberOfLines={1}>
              {job.customerName}
            </Text>
            {primaryAddr.length > 0 ? (
              <View style={styles.incomingPreviewMetaRow}>
                <Ionicons name="location-outline" size={14} color={C.primaryDeep} />
                <Text style={styles.incomingPreviewMetaText} numberOfLines={2}>
                  {primaryAddr}
                </Text>
              </View>
            ) : null}
            <View style={styles.incomingPreviewMetaRow}>
              <Ionicons name="calendar-outline" size={14} color={C.primaryDeep} />
              <Text style={styles.incomingPreviewMetaText} numberOfLines={1}>
                {scheduleText.replace(/\s*·\s*/g, " ")}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.incomingPreviewContentRow}>
          <View style={styles.incomingBriefcaseBox}>
            <MaterialCommunityIcons name="briefcase-outline" size={20} color={C.primaryDeep} />
          </View>
          <View style={styles.incomingPreviewCenterCol}>
            <View style={styles.incomingPreviewTagRow}>
              <View style={styles.incomingBidChip}>
                <Text style={styles.incomingBidChipText}>{t("worker.orders.bidCta")}</Text>
              </View>
              {categoryRaw ? (
                <View style={[styles.incomingBidChip, styles.incomingCategoryChip]}>
                  <Text style={[styles.incomingBidChipText, styles.incomingCategoryChipText]}>{categoryRaw}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.incomingPreviewNoteHead}>{t("worker.orders.incomingPreviewExtraHeading")}</Text>
            <Text style={styles.incomingPreviewNoteBody} numberOfLines={5}>
              {extraNote.length > 0 ? extraNote : t("worker.orders.incomingPreviewExtraEmpty")}
            </Text>
          </View>
          <View style={styles.incomingPreviewRightCol}>
            {job.budgetTotal != null && job.budgetTotal > 0 ? (
              <View style={styles.incomingPreviewRightRow}>
                <Ionicons name="wallet-outline" size={15} color={C.primaryDeep} />
                <View style={styles.incomingPreviewRightBlock}>
                  <Text style={styles.incomingPreviewRightLabel}>
                    {t("worker.orders.incomingPreviewBudgetLabel")}
                  </Text>
                  <Text style={styles.incomingPreviewRightValue} numberOfLines={1}>
                    {formatVnd(job.budgetTotal)}
                  </Text>
                </View>
              </View>
            ) : null}
            {job.providerType ? (
              <View style={styles.incomingPreviewRightRow}>
                <Ionicons name="people-outline" size={15} color={C.primaryDeep} />
                <View style={styles.incomingPreviewRightBlock}>
                  <Text style={styles.incomingPreviewRightLabel}>
                    {t("worker.orders.incomingPreviewRecruitLabel")}
                  </Text>
                  <Text style={styles.incomingPreviewRightValue} numberOfLines={2}>
                    {recruitRole}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  const handleBack = useCallback(() => {
    type Nav = typeof navigation;
    let nav: Nav | undefined = navigation;
    for (let i = 0; i < 5 && nav; i += 1) {
      if (nav.canGoBack()) {
        nav.goBack();
        return;
      }
      nav = nav.getParent() as Nav | undefined;
    }
    void setMode("customer");
  }, [navigation, setMode]);

  const showWorkerChatUnreadDot = useWorkerAnyCustomerUnread();

  const emptyLabel =
    activeTab === "new" && !online
      ? t("worker.orders.emptyOffline")
      : activeTab === "new"
        ? t("worker.orders.emptySent")
        : activeTab === "assigned"
          ? t("worker.orders.emptyAssigned")
          : t("worker.orders.emptyDone");

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[C.accent, C.primary, C.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <View style={styles.heroTopRow}>
          <Pressable
            style={styles.heroBackBtn}
            onPress={handleBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("worker.orders.backA11y")}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroTitleBlock}>
            <Text style={styles.heroTitle} numberOfLines={1}>
              {t("worker.orders.title")}
            </Text>
            <Text style={styles.heroSubtitle} numberOfLines={2}>
              {t("worker.orders.manageSubtitle")}
            </Text>
          </View>
          <View style={styles.heroActions}>
            <Pressable
              style={styles.filterBtn}
              onPress={() => navigateHomeToChatList(navigation)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("worker.chat.title")}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFFFFF" />
              {showWorkerChatUnreadDot ? <View style={styles.chatUnreadDot} /> : null}
            </Pressable>
            <Pressable
              style={styles.filterBtn}
              onPress={() => {
                navigation.navigate("WorkerOrdersFilter");
              }}
            >
              <Ionicons name="options-outline" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
        <View style={styles.statusRow}>
          <View style={styles.statusTextCol}>
            <Text style={styles.statusLabel}>{t("worker.home.jobStatusLabel")}</Text>
            <Text style={styles.statusValue}>
              {online ? t("worker.home.online") : t("worker.home.offline")}
            </Text>
            <Text style={styles.statusCity}>
              <Ionicons name="location-outline" size={12} color="rgba(255,255,255,0.88)" />{" "}
              {t("worker.home.workingArea", { city: workerCity })}
            </Text>
          </View>
          <Switch
            value={online}
            onValueChange={setOnline}
            trackColor={{ true: "#FDE68A", false: "rgba(255,255,255,0.32)" }}
            thumbColor={online ? C.primary : "#F8FAFC"}
            ios_backgroundColor="rgba(255,255,255,0.32)"
          />
        </View>

        <View style={styles.tabsWrap}>
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            const count =
              tab.id === "new"
                ? sentTabJobs.length
                : tab.id === "assigned"
                  ? assignedTabJobs.length
                  : doneJobs.length;
            return (
              <Pressable
                key={tab.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  <Text style={[styles.tabCountPrefix, active && styles.tabCountPrefixActive]}>{count}</Text>
                  {` ${tab.label}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 96 }]}
        showsVerticalScrollIndicator={false}
      >
        {visibleJobs.length === 0 ? (
          <View style={[styles.emptyCard, workerShadowSoft]}>
            <MaterialCommunityIcons
              name="clipboard-search-outline"
              size={44}
              color={C.textSubtle}
            />
            <Text style={styles.emptyTitle}>{emptyLabel}</Text>
            <Text style={styles.emptySub}>{t("worker.orders.emptySub")}</Text>
          </View>
        ) : (
          visibleJobs.map((job) => {
            const myBid = myBidForJob(job.id);
            const expanded = expandedJobId === job.id;
            const approvedBid = bids.find((b) => b.id === job.selectedBidId);
            const isDone = activeTab === "done";
            const onAssignedTab = activeTab === "assigned";
            const isAwaitingFee =
              job.status === "awaiting_partner_fee" &&
              !!myBid &&
              job.selectedBidId === myBid.id;
            const isAssignedBooked =
              job.status === "assigned" && job.assignedWorkerId === workerId;

            const feeVnd = marketplaceBidAppFeeVnd(approvedBid?.quoteAmount ?? 0);

            const addrLabel = (localizeJobAddressLabel(job, locale) || job.city || "").trim();
            const addrDetailRaw = (localizeJobAddressDetail(job, locale) ?? "").trim();
            const primaryAddr = addrDetailRaw.length > 0 ? addrDetailRaw : addrLabel;
            const jobNote = localizeJobNote(job, locale);
            const lookingForLabel =
              job.providerType === "photographer"
                ? t("worker.orders.lookingForPhotographer")
                : job.providerType === "model"
                  ? t("worker.orders.lookingForModel")
                  : "";

            const statusChipLabel = isDone
              ? t("worker.orders.statusDone")
              : isAwaitingFee
              ? t("worker.orders.statusAwaitingFee")
              : onAssignedTab && isAssignedBooked
              ? t("worker.orders.statusAssigned")
              : t("worker.orders.statusOpen");

            const metaScheduleText =
              (job.schedule && String(job.schedule).trim()) || formatJobPostedScheduleLine(job.createdAt);

            return (
              <View key={job.id} style={[styles.orderCard, styles.orderCardFrame, workerShadowSoft]}>
                <View style={styles.orderTopRow}>
                  <View style={styles.orderPosterAvatar}>
                    {job.customerAvatarUrl ? (
                      <Image source={{ uri: job.customerAvatarUrl }} style={styles.orderPosterAvatarImg} />
                    ) : (
                      <Text style={styles.orderPosterAvatarText}>{initialsFromName(job.customerName)}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.orderService} numberOfLines={2}>
                      {localizeJobServiceTitle(job, locale)}
                    </Text>
                    <Text style={styles.orderId}>
                      {t("worker.orders.orderCode", {
                        code: job.publicCode ?? job.id.slice(0, 10).toUpperCase(),
                      })}
                    </Text>
                    <Text style={styles.orderCustomerLine} numberOfLines={1}>
                      {t("worker.orders.customerPrefix")}: {job.customerName}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusChip,
                      isDone && styles.statusChipDone,
                      isAwaitingFee && styles.statusChipAwaiting,
                      !isDone && !isAwaitingFee && isAssignedBooked && styles.statusChipAssigned,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        isDone && styles.statusChipDoneText,
                        isAwaitingFee && styles.statusChipAwaitingText,
                        !isDone && !isAwaitingFee && isAssignedBooked && styles.statusChipAssignedText,
                      ]}
                    >
                      {statusChipLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaCompact}>
                  <Ionicons name="layers-outline" size={14} color={C.textSubtle} />
                  <Text style={styles.metaCompactText}>
                    {t("worker.orders.metaBidsSchedule", {
                      count: bidCountForJob(job.id),
                      schedule: metaScheduleText,
                    })}
                  </Text>
                </View>

                <View style={styles.orderBody}>
                  {primaryAddr.length > 0 ? (
                    <View
                      style={[
                        styles.orderRow,
                        addrDetailRaw.length > 0 ? styles.orderRowIndented : undefined,
                      ]}
                    >
                      <Ionicons
                        name={addrDetailRaw.length > 0 ? "navigate-outline" : "location-outline"}
                        size={13}
                        color={addrDetailRaw.length > 0 ? C.textSubtle : C.textMuted}
                      />
                      <Text
                        style={[
                          styles.orderRowText,
                          addrDetailRaw.length > 0 ? styles.orderRowMuted : undefined,
                        ]}
                        numberOfLines={2}
                      >
                        {primaryAddr}
                      </Text>
                    </View>
                  ) : null}
                  {job.budgetTotal != null && job.budgetTotal > 0 ? (
                    <View style={styles.orderRow}>
                      <Ionicons name="wallet-outline" size={13} color={C.textMuted} />
                      <Text style={styles.orderRowText}>
                        {t("worker.orders.cardBudgetPrefix")}
                        <Text style={styles.orderRowBudgetAmount}>{formatVnd(job.budgetTotal)}</Text>
                      </Text>
                    </View>
                  ) : null}
                  {lookingForLabel ? (
                    <View style={styles.orderRow}>
                      <Ionicons name="people-outline" size={13} color={C.textMuted} />
                      <Text style={styles.orderRowLookingFor}>{lookingForLabel}</Text>
                    </View>
                  ) : null}
                  {jobNote ? (
                    <View style={[styles.orderRow, styles.orderRowTop]}>
                      <Ionicons name="document-text-outline" size={13} color={C.textMuted} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.orderNoteHeading}>{t("worker.orders.cardNoteHeading")}</Text>
                        <Text style={styles.orderNoteBody} numberOfLines={2}>
                          {jobNote}
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>

                {onAssignedTab && (isAssignedBooked || isAwaitingFee) ? (
                  <View style={styles.recruiterBidCard}>
                    <View style={styles.recruiterBidTop}>
                      <View style={styles.recruiterLeft}>
                        <View style={styles.recruiterAvatar}>
                          {job.customerAvatarUrl ? (
                            <Image
                              source={{ uri: job.customerAvatarUrl }}
                              style={styles.recruiterAvatarImg}
                            />
                          ) : (
                            <Text style={styles.recruiterAvatarText}>
                              {initialsFromName(job.customerName)}
                            </Text>
                          )}
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.recruiterName} numberOfLines={1}>
                            {job.customerName}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.recruiterQuoteBox}>
                        <Text style={styles.recruiterQuoteLabel}>{t("worker.orders.bidQuoteLabel")}</Text>
                        <Text style={styles.recruiterQuoteValue}>
                          {formatVnd(approvedBid?.quoteAmount ?? myBid?.quoteAmount ?? 0)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.recruiterActionsRow}>
                      <Pressable
                        style={styles.recruiterOutlineBtn}
                        onPress={() => openWorkerJobChat(job.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t("worker.orders.chatCustomer")}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={17} color={C.primary} />
                        <Text style={styles.recruiterOutlineBtnText}>{t("worker.orders.chatCustomer")}</Text>
                      </Pressable>
                      <Pressable
                        style={styles.recruiterOutlineBtn}
                        onPress={() => openJobOnMap(job)}
                        accessibilityRole="button"
                        accessibilityLabel={t("worker.orders.openMap")}
                      >
                        <Ionicons name="map-outline" size={18} color={C.primary} />
                        <Text style={styles.recruiterOutlineBtnText}>{t("worker.orders.openMap")}</Text>
                        <Ionicons name="chevron-forward" size={18} color={C.primary} />
                      </Pressable>
                    </View>
                    <Pressable
                      style={styles.recruiterManageBidBtn}
                      onPress={() => setExpandedJobId((current) => (current === job.id ? null : job.id))}
                      accessibilityRole="button"
                      accessibilityLabel={t("worker.orders.manageBidCta")}
                    >
                      <Text style={styles.recruiterManageBidBtnText}>{t("worker.orders.manageBidCta")}</Text>
                      <Ionicons
                        name={expanded ? "chevron-down" : "chevron-forward"}
                        size={18}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.orderFooter}>
                    {isDone ? (
                      <View style={styles.orderFooterNew}>
                        <Text style={styles.bidCountTextNew}>
                          {t("worker.orders.bidSummaryFooter", {
                            count: bidCountForJob(job.id),
                            low:
                              lowestAnyBidOnJob(job.id) != null
                                ? formatVnd(lowestAnyBidOnJob(job.id) as number)
                                : "—",
                            you: myBid ? formatVnd(myBid.quoteAmount) : "—",
                          })}
                        </Text>
                        <View style={styles.doneAmountRow}>
                          <Text style={styles.doneAmountLabel}>{t("worker.orders.bidQuoteLabel")}</Text>
                          <Text style={styles.amountText}>
                            {formatVnd(approvedBid?.quoteAmount ?? myBid?.quoteAmount ?? 0)}
                          </Text>
                        </View>
                      </View>
                    ) : activeTab === "new" ? (
                      <View style={styles.orderFooterNew}>
                        <Text style={styles.bidCountTextNew}>
                          {t("worker.orders.bidSummaryFooter", {
                            count: bidCountForJob(job.id),
                            low:
                              lowestAnyBidOnJob(job.id) != null
                                ? formatVnd(lowestAnyBidOnJob(job.id) as number)
                                : "—",
                            you: myBid ? formatVnd(myBid.quoteAmount) : "—",
                          })}
                        </Text>
                        <View style={styles.secondaryActionsRow}>
                          <Pressable
                            style={styles.secondaryHalfBtn}
                            onPress={() => openWorkerJobChat(job.id)}
                            accessibilityRole="button"
                            accessibilityLabel={t("worker.orders.chatCustomer")}
                          >
                            <Ionicons name="chatbubble-ellipses-outline" size={16} color={C.accent} />
                            <Text style={styles.secondaryHalfBtnText}>{t("worker.orders.chatCustomer")}</Text>
                          </Pressable>
                          <Pressable
                            style={styles.secondaryHalfBtn}
                            onPress={() => openJobOnMap(job)}
                            accessibilityRole="button"
                            accessibilityLabel={t("worker.orders.openMap")}
                          >
                            <Ionicons name="map-outline" size={16} color={C.accent} />
                            <Text style={styles.secondaryHalfBtnText}>{t("worker.orders.openMap")}</Text>
                          </Pressable>
                        </View>
                        <Pressable
                          style={styles.primaryFullBtn}
                          onPress={() =>
                            setExpandedJobId((current) => (current === job.id ? null : job.id))
                          }
                        >
                          <Text style={styles.primaryFullBtnText}>{t("worker.orders.manageBidCta")}</Text>
                          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.bidCountText}>
                          {t("worker.orders.bidSummaryFooter", {
                            count: bidCountForJob(job.id),
                            low:
                              lowestAnyBidOnJob(job.id) != null
                                ? formatVnd(lowestAnyBidOnJob(job.id) as number)
                                : "—",
                            you: myBid ? formatVnd(myBid.quoteAmount) : "—",
                          })}
                        </Text>
                        <View style={[styles.primaryBtn, styles.primaryBtnMuted]}>
                          <Ionicons name="checkmark" size={13} color={C.primaryDeep} />
                          <Text style={[styles.primaryBtnText, { color: C.primaryDeep }]}>
                            {t("worker.orders.doneCta")}
                          </Text>
                        </View>
                      </>
                    )}
                  </View>
                )}

                {isAwaitingFee && (!onAssignedTab || expanded) ? (
                  <View style={styles.feePanel}>
                    <Text style={styles.feePanelTitle}>{t("worker.orders.feePanelTitle")}</Text>
                    <Text style={styles.feePanelBody}>
                      {myBid &&
                      (myBid.appFeePaid ?? 0) >= marketplaceBidAppFeeVnd(myBid.quoteAmount)
                        ? partnerPaidCastingCount > 0
                          ? t("worker.orders.feePanelBodyPrepaidGate", {
                              balance: formatVnd(walletBalance),
                              min: formatVnd(MARKETPLACE_PARTNER_ACCEPT_GATE_VND),
                            })
                          : t("worker.orders.feePanelBodyPrepaidFirst", {
                              balance: formatVnd(walletBalance),
                            })
                        : partnerPaidCastingCount > 0
                          ? t("worker.orders.feePanelBodyRepeat", {
                              fee: formatVnd(feeVnd),
                              min: formatVnd(MARKETPLACE_PARTNER_ACCEPT_GATE_VND),
                              balance: formatVnd(walletBalance),
                            })
                          : t("worker.orders.feePanelBodyFirstJob", {
                              fee: formatVnd(feeVnd),
                              balance: formatVnd(walletBalance),
                            })}
                    </Text>
                    <View style={styles.feeBtnRow}>
                      <Pressable style={styles.feeChatBtn} onPress={() => openWorkerJobChat(job.id)}>
                        <Ionicons name="chatbubble-ellipses-outline" size={15} color={C.primary} />
                        <Text style={styles.feeChatBtnText}>{t("worker.orders.messageRecruiter")}</Text>
                      </Pressable>
                      <Pressable style={[styles.feePrimaryBtn, styles.feeRowCompactBtn]} onPress={openTopUp}>
                        <Text style={styles.feePrimaryBtnText}>{t("worker.orders.feeTopUp")}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => onDeclineSelection(job.id)}
                        style={[styles.feeDeclineSolidBtn, styles.feeRowCompactBtn]}
                        accessibilityRole="button"
                        accessibilityLabel={t("worker.orders.feeDecline")}
                      >
                        <Text style={styles.feeDeclineSolidBtnText}>{t("worker.orders.feeDecline")}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {onAssignedTab && expanded && isAssignedBooked && !isAwaitingFee && myBid ? (
                  <View style={styles.assignedBidManageBox}>
                    <Text style={styles.bidFormLabel}>{t("worker.orders.bidIntroLabel")}</Text>
                    <Text style={styles.assignedBidManageIntro} numberOfLines={8}>
                      {myBid.introMessage?.trim() || t("worker.orders.bidIntroNone")}
                    </Text>
                  </View>
                ) : null}

                {activeTab === "new" && expanded ? (
                  <View style={styles.bidForm}>
                    {/* Tham chiếu ngân sách & đối thủ — giúp worker chào giá cạnh tranh */}
                    {(job.budgetTotal && job.budgetTotal > 0) || lowestAnyBidOnJob(job.id) != null ? (
                      <View style={styles.bidRefBox}>
                        {job.budgetTotal && job.budgetTotal > 0 ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="wallet-outline" size={14} color={C.primaryDeep} />
                            <Text style={styles.bidRefText}>
                              {t("worker.orders.bidRefBudget")}{" "}
                              <Text style={styles.bidRefValue}>{formatVnd(job.budgetTotal)}</Text>
                            </Text>
                          </View>
                        ) : null}
                        {lowestAnyBidOnJob(job.id) != null ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="trending-down" size={14} color="#B91C1C" />
                            <Text style={styles.bidRefText}>
                              {t("worker.orders.bidLowestOnJob")}{" "}
                              <Text style={[styles.bidRefValue, { color: "#B91C1C" }]}>
                                {formatVnd(lowestAnyBidOnJob(job.id) as number)}
                              </Text>
                              {" · "}
                              <Text style={styles.bidRefHint}>{t("worker.orders.bidRefHint")}</Text>
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    <Text style={styles.bidFormLabel}>{t("worker.orders.bidAmountLabel")}</Text>
                    <TextInput
                      value={
                        quoteMap[job.id] ??
                        (myBid?.quoteAmount ? myBid.quoteAmount.toLocaleString("vi-VN") : "")
                      }
                      onChangeText={(val) =>
                        setQuoteMap((prev) => ({ ...prev, [job.id]: formatQuoteInput(val) }))
                      }
                      placeholder={
                        job.budgetTotal && job.budgetTotal > 0
                          ? t("worker.orders.exampleBudget", {
                              amount: Math.round(job.budgetTotal * 0.9).toLocaleString("vi-VN"),
                            })
                          : t("worker.orders.exampleAmount")
                      }
                      placeholderTextColor={C.textSubtle}
                      keyboardType="numeric"
                      style={styles.bidInput}
                    />
                    <View style={styles.bidSuggestBlock}>
                      <Text style={styles.bidSuggestLabel}>{t("worker.orders.bidQuickSuggest")}</Text>
                      <View style={styles.bidChipRow}>
                        {quickSuggestAmounts(job).map((amt) => (
                          <Pressable
                            key={`${job.id}-s-${amt}`}
                            style={styles.bidChip}
                            onPress={() =>
                              setQuoteMap((prev) => ({
                                ...prev,
                                [job.id]: amt.toLocaleString("vi-VN"),
                              }))
                            }
                          >
                            <Text style={styles.bidChipText}>{formatVnd(amt)}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                    <Text style={styles.bidFormLabel}>{t("worker.orders.bidIntroLabel")}</Text>
                    <TextInput
                      value={introMap[job.id] ?? myBid?.introMessage ?? ""}
                      onChangeText={(val) =>
                        setIntroMap((prev) => ({ ...prev, [job.id]: val }))
                      }
                      placeholder={t("worker.orders.bidIntroPlaceholder")}
                      placeholderTextColor={C.textSubtle}
                      multiline
                      maxLength={400}
                      style={[styles.bidInput, styles.bidInputMulti]}
                    />
                    <Pressable
                      style={styles.submitBtn}
                      onPress={() => sendBid(job.id, job.budgetTotal)}
                    >
                      <Ionicons name="cash-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.submitBtnText}>
                        {myBid ? t("worker.orders.updateBidSubmit") : t("worker.orders.submitBid")}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={incomingModalJob != null && isOrdersScreenFocused}
        transparent
        animationType="slide"
        onRequestClose={handleIncomingRequestClose}
      >
        <View style={styles.incomingModalRoot}>
          <Pressable style={styles.incomingBackdropFill} onPress={handleIncomingRequestClose} />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.incomingKeyboardAvoid}
          >
            {incomingModalJob ? (
              <View
                style={[
                  styles.incomingSheet,
                  { paddingBottom: insets.bottom + (incomingStep === "preview" ? 8 : 18) },
                ]}
              >
                {incomingStep === "preview" ? (
                  <View style={styles.incomingPreviewSheetBody}>
                    <View style={styles.incomingHandle} />
                    <View style={styles.incomingSectionHeader}>
                      <View style={styles.incomingMegaphoneBox}>
                        <Ionicons name="megaphone-outline" size={22} color={C.primaryDeep} />
                      </View>
                      <View style={styles.incomingSectionTitleWrap}>
                        <View style={styles.incomingSectionTitleRow}>
                          <Text style={styles.incomingSectionTitle} numberOfLines={5}>
                            {workerIncomingJobHeadline(incomingModalJob, locale)}
                          </Text>
                          <Ionicons name="sparkles" size={16} color={C.primaryDeep} />
                          <Ionicons name="sparkles" size={14} color={C.primary} />
                        </View>
                      </View>
                      <View style={styles.incomingLatestBadge}>
                        <Text style={styles.incomingLatestBadgeText}>{t("worker.orders.incomingLatestBadge")}</Text>
                      </View>
                    </View>
                    <View style={styles.incomingPreviewShell}>
                      {incomingPreviewCard(incomingModalJob)}
                      <View style={styles.incomingPreviewActions}>
                        <View style={styles.incomingBtnRow}>
                          <Pressable
                            style={[styles.incomingGhostBtn, styles.incomingGhostBtnRow, { flex: 1 }]}
                            onPress={openIncomingJobChat}
                            accessibilityRole="button"
                            accessibilityLabel={t("worker.tabs.chat")}
                          >
                            <Ionicons name="chatbubble-outline" size={18} color={C.primaryDeep} />
                            <Text style={styles.incomingGhostBtnText}>{t("worker.tabs.chat")}</Text>
                          </Pressable>
                          <Pressable
                            style={[styles.incomingPrimaryBtn, { flex: 1 }]}
                            onPress={() => setIncomingStep("bid")}
                            accessibilityRole="button"
                            accessibilityLabel={t("worker.orders.incomingOpenBidForm")}
                          >
                            <MaterialCommunityIcons name="format-list-bulleted" size={18} color="#FFFFFF" />
                            <Text style={styles.incomingPrimaryBtnText}>
                              {t("worker.orders.incomingOpenBidForm")}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                      <View style={styles.incomingPreviewFooter}>
                        <Ionicons name="information-circle-outline" size={16} color={C.primaryDeep} />
                        <Text style={styles.incomingDismissHint}>{t("worker.orders.incomingDismissNoBidHint")}</Text>
                      </View>
                    </View>
                  </View>
                ) : (
                  <>
                    <ScrollView
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={false}
                      style={styles.incomingScrollCapped}
                      contentContainerStyle={styles.incomingScrollContent}
                    >
                      {incomingStep === "bid" ? (
                  <>
                    <View style={styles.incomingBidHeaderRow}>
                      <Pressable
                        hitSlop={10}
                        onPress={() => setIncomingStep("preview")}
                        accessibilityRole="button"
                        accessibilityLabel={t("worker.orders.incomingCancelBidForm")}
                      >
                        <Text style={styles.incomingBackLink}>{t("worker.orders.incomingCancelBidForm")}</Text>
                      </Pressable>
                      <Pressable hitSlop={10} onPress={() => dismissIncomingJob(incomingModalJob.id)}>
                        <Text style={styles.incomingDismissLink}>{t("worker.orders.incomingDismissNoBid")}</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.incomingSheetHeading}>{t("worker.orders.incomingBidTitle")}</Text>
                    <Text style={styles.incomingBidJobHeadline} numberOfLines={2}>
                      {workerIncomingJobHeadline(incomingModalJob, locale)}
                    </Text>
                    <Text style={styles.incomingBidSub}>
                      {t("worker.orders.incomingBidSub", {
                        budget:
                          incomingModalJob.budgetTotal != null && incomingModalJob.budgetTotal > 0
                            ? formatVnd(incomingModalJob.budgetTotal)
                            : "—",
                      })}
                    </Text>
                    {incomingJobSummaryRows(incomingModalJob)}
                    {(incomingModalJob.budgetTotal && incomingModalJob.budgetTotal > 0) ||
                    lowestAnyBidOnJob(incomingModalJob.id) != null ? (
                      <View style={[styles.bidRefBox, { marginTop: 12 }]}>
                        {incomingModalJob.budgetTotal && incomingModalJob.budgetTotal > 0 ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="wallet-outline" size={14} color={C.primaryDeep} />
                            <Text style={styles.bidRefText}>
                              {t("worker.orders.bidRefBudget")}{" "}
                              <Text style={styles.bidRefValue}>{formatVnd(incomingModalJob.budgetTotal)}</Text>
                            </Text>
                          </View>
                        ) : null}
                        {lowestAnyBidOnJob(incomingModalJob.id) != null ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="trending-down" size={14} color="#B91C1C" />
                            <Text style={styles.bidRefText}>
                              {t("worker.orders.bidLowestOnJob")}{" "}
                              <Text style={[styles.bidRefValue, { color: "#B91C1C" }]}>
                                {formatVnd(lowestAnyBidOnJob(incomingModalJob.id) as number)}
                              </Text>
                              {" · "}
                              <Text style={styles.bidRefHint}>{t("worker.orders.bidRefHint")}</Text>
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                    <Text style={[styles.bidFormLabel, { marginTop: 10 }]}>
                      {t("worker.orders.bidAmountLabel")}
                    </Text>
                    <TextInput
                      value={
                        quoteMap[incomingModalJob.id] ??
                        (myBidForJob(incomingModalJob.id)?.quoteAmount
                          ? myBidForJob(incomingModalJob.id)!.quoteAmount.toLocaleString("vi-VN")
                          : "")
                      }
                      onChangeText={(val) =>
                        setQuoteMap((prev) => ({ ...prev, [incomingModalJob.id]: formatQuoteInput(val) }))
                      }
                      placeholder={
                        incomingModalJob.budgetTotal && incomingModalJob.budgetTotal > 0
                          ? t("worker.orders.exampleBudget", {
                              amount: Math.round(incomingModalJob.budgetTotal * 0.9).toLocaleString("vi-VN"),
                            })
                          : t("worker.orders.exampleAmount")
                      }
                      placeholderTextColor={C.textSubtle}
                      keyboardType="numeric"
                      style={styles.bidInput}
                    />
                    <View style={styles.bidSuggestBlock}>
                      <Text style={styles.bidSuggestLabel}>{t("worker.orders.bidQuickSuggest")}</Text>
                      <View style={styles.bidChipRow}>
                        {quickSuggestAmounts(incomingModalJob).map((amt) => (
                          <Pressable
                            key={`${incomingModalJob.id}-s-${amt}`}
                            style={styles.bidChip}
                            onPress={() =>
                              setQuoteMap((prev) => ({
                                ...prev,
                                [incomingModalJob.id]: amt.toLocaleString("vi-VN"),
                              }))
                            }
                          >
                            <Text style={styles.bidChipText}>{formatVnd(amt)}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                    <Text style={styles.bidFormLabel}>{t("worker.orders.bidIntroLabel")}</Text>
                    <TextInput
                      value={introMap[incomingModalJob.id] ?? myBidForJob(incomingModalJob.id)?.introMessage ?? ""}
                      onChangeText={(val) =>
                        setIntroMap((prev) => ({ ...prev, [incomingModalJob.id]: val }))
                      }
                      placeholder={t("worker.orders.bidIntroPlaceholder")}
                      placeholderTextColor={C.textSubtle}
                      multiline
                      maxLength={400}
                      style={[styles.bidInput, styles.bidInputMulti]}
                    />
                    <Pressable
                      style={[styles.submitBtn, incomingSubmitting && styles.submitBtnDisabled]}
                      disabled={incomingSubmitting}
                      onPress={() => void sendBid(incomingModalJob.id, incomingModalJob.budgetTotal, true)}
                    >
                      {incomingSubmitting ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <>
                          <Ionicons name="cash-outline" size={15} color="#FFFFFF" />
                          <Text style={styles.submitBtnText}>{t("worker.orders.submitBid")}</Text>
                        </>
                      )}
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text style={styles.incomingSheetHeading}>{t("worker.orders.incomingPostBidTitle")}</Text>
                    <Text style={styles.incomingPostBidSub}>{t("worker.orders.incomingPostBidSub")}</Text>
                    {incomingJobSummaryRows(incomingModalJob)}
                    <View style={[styles.incomingBtnRow, { marginTop: 18 }]}>
                      <Pressable style={[styles.incomingGhostBtn, { flex: 1 }]} onPress={closeIncomingPostBidNoChat}>
                        <Text style={styles.incomingGhostBtnText}>{t("worker.orders.incomingClosePanel")}</Text>
                      </Pressable>
                      <Pressable style={[styles.incomingPrimaryBtn, { flex: 1 }]} onPress={openIncomingJobChat}>
                        <Ionicons name="chatbubble-ellipses-outline" size={17} color="#FFFFFF" />
                        <Text style={styles.incomingPrimaryBtnText}>{t("worker.orders.incomingOpenChat")}</Text>
                      </Pressable>
                    </View>
                  </>
                )}
                    </ScrollView>
                  </>
                )}
              </View>
            ) : null}
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  scroll: { flex: 1 },

  hero: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  heroTitleBlock: { flex: 1, minWidth: 0, marginRight: 8, paddingTop: 2 },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  heroSubtitle: {
    marginTop: 4,
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  heroBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.28)",
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filterBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  chatUnreadDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.danger,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  statusRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  statusTextCol: { flex: 1, gap: 2 },
  statusLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "700",
    letterSpacing: 0.2,
    textTransform: "uppercase",
  },
  statusValue: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  statusCity: { color: "rgba(255,255,255,0.88)", fontSize: 11, fontWeight: "500" },

  tabsWrap: {
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.24)",
    padding: 5,
    flexDirection: "row",
    gap: 5,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: "#FFFFFF" },
  tabText: { color: "rgba(255,255,255,0.92)", fontWeight: "700", fontSize: 12 },
  tabTextActive: { color: C.primaryDeep },
  tabCountPrefix: { fontWeight: "900", fontVariant: ["tabular-nums"] },
  tabCountPrefixActive: { color: C.primaryDeep },

  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
    flexGrow: 1,
  },

  emptyCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 30,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  emptySub: { color: C.textMuted, fontSize: 12, textAlign: "center" },

  orderCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(124, 58, 237, 0.28)",
  },
  orderCardFrame: {
    borderColor: "#C4B5FD",
  },
  orderTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  orderPosterAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  orderPosterAvatarImg: { width: 48, height: 48, borderRadius: 24 },
  orderPosterAvatarText: { color: C.accent, fontSize: 16, fontWeight: "900" },
  orderService: { color: C.text, fontSize: 17, fontWeight: "800" },
  orderId: { color: C.textMuted, fontSize: 11, marginTop: 3, fontWeight: "600" },
  orderCustomerLine: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },
  metaCompact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingBottom: 2,
  },
  metaCompactText: {
    flex: 1,
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "700",
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: C.accentSoft,
    alignSelf: "flex-start",
  },
  statusChipAssigned: { backgroundColor: "#E0E7FF" },
  statusChipAwaiting: { backgroundColor: "#FEF3C7" },
  statusChipDone: { backgroundColor: "#DCFCE7" },
  statusChipText: { color: C.accent, fontSize: 10, fontWeight: "800" },
  statusChipAssignedText: { color: "#4338CA" },
  statusChipAwaitingText: { color: "#B45309" },
  statusChipDoneText: { color: "#166534" },

  orderBody: {
    marginTop: 12,
    gap: 5,
  },
  orderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  orderRowTop: { alignItems: "flex-start" },
  orderRowIndented: { paddingLeft: 4 },
  orderRowText: { color: C.textMuted, fontSize: 12, fontWeight: "600", flex: 1 },
  orderRowBudgetAmount: {
    color: C.accent,
    fontSize: 12,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  orderRowLookingFor: {
    flex: 1,
    color: C.text,
    fontSize: 12,
    fontWeight: "800",
  },
  orderRowMuted: { color: C.textSubtle, fontSize: 11, fontWeight: "600" },
  orderNoteHeading: {
    color: C.text,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 3,
  },
  orderNoteBody: {
    color: C.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },

  recruiterBidCard: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    gap: 12,
  },
  recruiterBidTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  recruiterLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 },
  recruiterAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  recruiterAvatarImg: { width: 48, height: 48, borderRadius: 24 },
  recruiterAvatarText: { color: C.primaryDeep, fontSize: 15, fontWeight: "900" },
  recruiterName: { color: C.text, fontSize: 15, fontWeight: "900" },
  recruiterQuoteBox: { alignItems: "flex-end", paddingLeft: 8 },
  recruiterQuoteLabel: { fontSize: 11, fontWeight: "700", color: C.textMuted },
  recruiterQuoteValue: { marginTop: 2, fontSize: 18, fontWeight: "900", color: C.accent },
  recruiterActionsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 4,
  },
  recruiterOutlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.primary,
    backgroundColor: C.surface,
  },
  recruiterOutlineBtnText: { color: C.primary, fontWeight: "800", fontSize: 13 },
  recruiterManageBidBtn: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.primary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  recruiterManageBidBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  assignedBidManageBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    gap: 6,
  },
  assignedBidManageIntro: {
    fontSize: 13,
    lineHeight: 19,
    color: C.text,
    fontWeight: "600",
  },

  orderFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },
  orderFooterNew: {
    width: "100%",
    gap: 10,
  },
  secondaryActionsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  secondaryHalfBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.accent,
    backgroundColor: C.surface,
  },
  secondaryHalfBtnText: { color: C.accent, fontWeight: "800", fontSize: 12 },
  primaryFullBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.primary,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  primaryFullBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  doneAmountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  doneAmountLabel: { fontSize: 12, fontWeight: "700", color: C.textMuted },
  bidCountTextNew: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
    paddingVertical: 2,
  },
  orderFooterBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    flexWrap: "wrap",
  },
  outlineChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: C.primary,
    backgroundColor: C.surface,
  },
  outlineChatBtnText: { color: C.primary, fontWeight: "800", fontSize: 12 },
  amountText: { color: C.primary, fontSize: 15, fontWeight: "900" },
  bidCountText: { color: C.textMuted, fontSize: 11, fontWeight: "600", flex: 1 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: C.primary,
    borderRadius: 999,
  },
  primaryBtnMuted: { backgroundColor: C.primarySoft },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },

  bidForm: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    gap: 6,
  },
  bidRefBox: {
    backgroundColor: C.primaryFaint,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    marginBottom: 4,
  },
  bidRefRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bidRefText: {
    flex: 1,
    color: C.text,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  bidRefValue: {
    color: C.primaryDeep,
    fontWeight: "800",
  },
  bidRefHint: {
    color: C.textMuted,
    fontWeight: "600",
    fontStyle: "italic",
  },
  bidWalletReqHint: {
    marginTop: 6,
    fontSize: 12,
    color: "#B45309",
    fontWeight: "600",
    lineHeight: 17,
  },
  bidFormLabel: { color: C.text, fontSize: 12, fontWeight: "700" },
  bidInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.text,
    fontSize: 13,
    fontWeight: "600",
  },
  bidInputMulti: { minHeight: 68, textAlignVertical: "top" },
  bidSuggestBlock: { marginTop: 8, gap: 6 },
  bidSuggestLabel: { fontSize: 11, fontWeight: "800", color: C.textMuted },
  bidChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  bidChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: C.primaryFaint,
    borderWidth: 1,
    borderColor: C.primary,
  },
  bidChipText: { fontSize: 12, fontWeight: "800", color: C.primaryDeep },
  submitBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: C.primary,
    height: 44,
    borderRadius: 12,
  },
  submitBtnDisabled: { opacity: 0.65 },
  submitBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },

  incomingModalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  incomingBackdropFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.52)",
  },
  incomingKeyboardAvoid: {
    width: "100%",
    flexGrow: 0,
  },
  incomingSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    maxHeight: "88%",
    alignSelf: "stretch",
    flexGrow: 0,
    flexShrink: 1,
    ...workerShadowSoft,
  },

  incomingPreviewSheetBody: {
    flexGrow: 0,
  },
  incomingScrollContent: {
    flexGrow: 0,
    paddingBottom: 8,
  },
  incomingScrollCapped: {
    maxHeight: 520,
  },
  incomingHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.border,
    marginBottom: 16,
  },
  incomingSectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 14,
  },
  incomingMegaphoneBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.primaryFaint,
    borderWidth: 1,
    borderColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  incomingSectionTitleWrap: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
  },
  incomingSectionTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  incomingSectionTitle: {
    color: C.primaryDeep,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: -0.2,
    lineHeight: 21,
  },
  incomingLatestBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: C.primary,
  },
  incomingLatestBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  incomingPreviewShell: {
    backgroundColor: C.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
    ...workerShadowSoft,
  },
  incomingPreviewInner: {
    padding: 16,
  },
  incomingPreviewActions: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    paddingTop: 2,
  },
  incomingPreviewFooter: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: C.primaryFaint,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.primarySoft,
  },
  incomingPreviewUserRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  incomingPreviewAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primaryFaint,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  incomingPreviewAvatarImg: { width: 48, height: 48, borderRadius: 24 },
  incomingPreviewAvatarText: {
    fontSize: 16,
    fontWeight: "900",
    color: C.primaryDeep,
  },
  incomingPreviewUserCol: { flex: 1, minWidth: 0, gap: 6 },
  incomingPreviewName: {
    fontSize: 16,
    fontWeight: "900",
    color: C.text,
  },
  incomingPreviewMetaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  incomingPreviewMetaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: C.textMuted,
    lineHeight: 17,
  },
  incomingPreviewContentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  incomingBriefcaseBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    borderWidth: 1,
    borderColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  incomingPreviewCenterCol: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  incomingPreviewTagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
  },
  incomingBidChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: C.primary,
  },
  incomingBidChipText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.2,
  },
  incomingCategoryChip: {
    backgroundColor: C.primaryFaint,
    borderWidth: 1,
    borderColor: C.primarySoft,
  },
  incomingCategoryChipText: {
    color: C.primaryDeep,
    fontWeight: "800",
  },
  incomingPreviewNoteHead: {
    fontSize: 14,
    fontWeight: "900",
    color: C.text,
    letterSpacing: -0.2,
  },
  incomingPreviewNoteBody: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textMuted,
    lineHeight: 17,
  },
  incomingPreviewRightCol: {
    width: "34%",
    alignItems: "flex-end",
    gap: 12,
  },
  incomingPreviewRightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    width: "100%",
    justifyContent: "flex-end",
  },
  incomingPreviewRightBlock: {
    flexShrink: 1,
    alignItems: "flex-end",
    gap: 2,
    maxWidth: "100%",
  },
  incomingPreviewRightLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: C.textMuted,
    textAlign: "right",
    letterSpacing: 0.1,
  },
  incomingPreviewRightValue: {
    fontSize: 13,
    fontWeight: "900",
    color: C.primaryDeep,
    textAlign: "right",
    letterSpacing: -0.2,
  },
  incomingGhostBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  incomingSheetHeading: {
    color: C.text,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  incomingBidJobHeadline: {
    marginTop: 2,
    marginBottom: 8,
    color: C.primaryDeep,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },
  incomingHintCallout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: C.primaryFaint,
    borderWidth: 1,
    borderColor: C.primarySoft,
  },
  incomingDismissHint: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: C.textMuted,
    fontWeight: "600",
  },
  incomingSummary: {
    marginTop: 12,
    gap: 14,
    padding: 16,
    borderRadius: 18,
    backgroundColor: C.surfaceAlt,
    borderWidth: 1,
    borderColor: C.border,
  },
  incomingSummaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  incomingIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  incomingSummaryTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  incomingRowMeta: {
    fontSize: 11,
    fontWeight: "800",
    color: C.textSubtle,
    letterSpacing: 0.2,
  },
  incomingRowEmphasis: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
    lineHeight: 20,
  },
  incomingRowAddress: {
    fontSize: 13,
    fontWeight: "600",
    color: C.textMuted,
    lineHeight: 19,
  },
  incomingRowTop: { alignItems: "flex-start" },
  incomingNoteHead: {
    color: C.text,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 2,
  },
  incomingNoteBody: {
    color: C.textMuted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  incomingBtnRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 0,
  },
  incomingPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: C.primary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  incomingPrimaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  incomingGhostBtn: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.primary,
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: C.surface,
  },
  incomingGhostBtnText: { color: C.primaryDeep, fontWeight: "800", fontSize: 13 },
  incomingBidHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  incomingBackLink: {
    color: C.primary,
    fontWeight: "800",
    fontSize: 13,
  },
  incomingDismissLink: {
    color: C.textMuted,
    fontWeight: "700",
    fontSize: 13,
  },
  incomingBidSub: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  incomingPostBidSub: {
    marginTop: 4,
    color: C.textMuted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },

  feePanel: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    gap: 8,
  },
  feePanelTitle: { fontSize: 13, fontWeight: "800", color: C.text },
  feePanelBody: { fontSize: 12, lineHeight: 17, color: C.textMuted, fontWeight: "600" },
  feeBtnRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  feeRowCompactBtn: { flex: 1, minWidth: 0, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10 },
  feeChatBtn: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.primary,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: C.surface,
  },
  feeChatBtnText: { color: C.primary, fontWeight: "800", fontSize: 11 },
  feePrimaryBtn: {
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  feePrimaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 11 },
  feeDeclineSolidBtn: {
    backgroundColor: C.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  feeDeclineSolidBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 11 },
});

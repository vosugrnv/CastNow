import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo, useState } from "react";
import { CommonActions, useFocusEffect, useNavigation } from "@react-navigation/native";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";

import { LocationMapPreview } from "../../components/LocationMapPreview";
import { useLocale } from "../../contexts/LocaleContext";
import { useMarketplace, type MarketplaceBid, type MarketplaceJob } from "../../contexts/MarketplaceContext";
import { formatErrorMessage } from "../../lib/formatErrorMessage";
import { isSupabaseConfigured } from "../../lib/supabase";
import { localizeJobAddressDetail, localizeJobAddressLabel, localizeJobServiceTitle } from "../../lib/localizeJobContent";
import { BookingStackParamList } from "../../navigation/BookingStack";
import type { CustomerTabsParamList } from "../../navigation/customerTabsTypes";
import type { HomeStackParamList } from "../../navigation/HomeStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "CastingSeeking">;

const FALLBACK_CENTER = { lat: 10.7769, lng: 106.7009 };

function isUuid(v: string | undefined): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function normalizeWorkerProfileId(raw: string | undefined): string {
  if (!raw) return "";
  if (raw.startsWith("worker-")) return raw.slice("worker-".length);
  return raw;
}

const money = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)} đ`;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? "?"}${parts[parts.length - 1][0] ?? "?"}`.toUpperCase();
}

function jobStatusLabel(job: MarketplaceJob, t: (k: string) => string): string {
  switch (job.status) {
    case "open":
      return t("activity.statusOpen");
    case "awaiting_partner_fee":
      return t("activity.statusAwaitingFee");
    case "assigned":
      return t("activity.statusAssigned");
    case "completed":
      return t("activity.statusCompleted");
    default:
      return t("activity.statusOpen");
  }
}

function SheetBidCard({
  bid,
  quoteLabel,
  introLabel,
  showActions,
  confirmingBidId,
  chatLabel,
  confirmLabel,
  savingsHint,
  profileLinkLabel,
  onOpenProfile,
  onChat,
  onConfirm,
}: {
  bid: MarketplaceBid;
  quoteLabel: string;
  introLabel: string;
  showActions: boolean;
  confirmingBidId: string | null;
  chatLabel: string;
  confirmLabel: string;
  /** Dòng «Tiết kiệm …» khi báo giá thấp hơn ngân sách tin. */
  savingsHint?: string | null;
  profileLinkLabel?: string;
  onOpenProfile?: () => void;
  onChat: () => void;
  onConfirm: () => void;
}) {
  const confirmLocked = confirmingBidId !== null;
  const dimConfirm = confirmLocked && confirmingBidId !== bid.id;

  return (
    <View style={s.bidSheetCard}>
      <View style={s.bidSheetTop}>
        <Pressable
          onPress={onOpenProfile}
          disabled={!onOpenProfile}
          style={({ pressed }) => [s.bidAvatar, onOpenProfile && pressed && { opacity: 0.85 }]}
        >
          {bid.workerAvatarUrl ? (
            <Image source={{ uri: bid.workerAvatarUrl }} style={s.bidAvatarImg} />
          ) : (
            <Text style={s.bidAvatarTxt}>{getInitials(bid.workerName)}</Text>
          )}
        </Pressable>
        <View style={s.bidSheetMid}>
          <Text style={s.bidSheetName} numberOfLines={1}>
            {bid.workerName}
          </Text>
          {onOpenProfile && profileLinkLabel ? (
            <Pressable onPress={onOpenProfile} hitSlop={6}>
              <Text style={s.bidProfileLink} numberOfLines={1}>
                {profileLinkLabel}
              </Text>
            </Pressable>
          ) : (
            <Text style={s.bidSheetMeta} numberOfLines={1}>
              {bid.workerCity}
            </Text>
          )}
        </View>
        <View style={s.bidSheetPriceCol}>
          <Text style={s.bidSheetPriceLabel}>{quoteLabel}</Text>
          <Text style={s.bidSheetPrice}>{money(bid.quoteAmount)}</Text>
        </View>
      </View>
      {savingsHint ? <Text style={s.bidSavingsHint}>{savingsHint}</Text> : null}
      {bid.introMessage.trim() ? (
        <Text style={s.bidSheetIntro} numberOfLines={4}>
          {introLabel}: {bid.introMessage.trim()}
        </Text>
      ) : null}
      {showActions ? (
        <View style={s.bidActionsRow}>
          <Pressable style={s.bidMsgOutline} onPress={onChat}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={bookingTheme.colors.primary} />
            <Text style={s.bidMsgOutlineText}>{chatLabel}</Text>
          </Pressable>
          <Pressable
            style={[s.bidConfirmSolid, dimConfirm && s.bidConfirmSolidDisabled]}
            onPress={onConfirm}
            disabled={confirmLocked}
          >
            <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={s.bidConfirmSolidText}>{confirmLabel}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function CastingSeekingScreen({ navigation, route }: Props) {
  const { t, locale } = useLocale();
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const { jobs, bids, approveWorkerBid, refreshMarketplaceRemote } = useMarketplace();
  const { jobId, publicCode: codeFromRoute } = route.params;
  const [confirmingBidId, setConfirmingBidId] = useState<string | null>(null);

  const job = useMemo(() => jobs.find((j) => j.id === jobId), [jobs, jobId]);

  useFocusEffect(
    useCallback(() => {
      if (!isSupabaseConfigured) return;
      void refreshMarketplaceRemote();
    }, [refreshMarketplaceRemote]),
  );

  const jobBids = useMemo((): MarketplaceBid[] => {
    const list = bids.filter((b) => b.jobId === jobId);
    return [...list].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [bids, jobId]);

  const mapLat = typeof job?.lat === "number" ? job.lat : FALLBACK_CENTER.lat;
  const mapLng = typeof job?.lng === "number" ? job.lng : FALLBACK_CENTER.lng;
  const displayCode = job?.publicCode ?? codeFromRoute ?? "—";

  const goToActivity = () => {
    const homeNav = navigation.getParent<NativeStackNavigationProp<HomeStackParamList>>();
    const tabNav = homeNav?.getParent<BottomTabNavigationProp<CustomerTabsParamList>>();
    if (homeNav) {
      homeNav.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: "HomeMain" }],
        }),
      );
    }
    tabNav?.navigate("Activity", { openJobId: jobId });
  };

  const openChatWithWorker = useCallback(
    (workerId: string) => {
      const homeNav = navigation.getParent<NativeStackNavigationProp<HomeStackParamList>>();
      const tabNav = homeNav?.getParent<BottomTabNavigationProp<CustomerTabsParamList>>();
      tabNav?.navigate("Home", { screen: "ChatRoom", params: { workerId } });
    },
    [navigation],
  );

  const openPartnerPublicProfile = useCallback(
    (bid: MarketplaceBid) => {
      const wid = normalizeWorkerProfileId(bid.workerId);
      if (!isUuid(wid)) {
        Alert.alert(t("common.castnow"), t("activity.openPartnerProfileUnavailable"));
        return;
      }
      const homeNav = navigation.getParent<NativeStackNavigationProp<HomeStackParamList>>();
      const tabNav = homeNav?.getParent<BottomTabNavigationProp<CustomerTabsParamList>>();
      tabNav?.navigate("Account", {
        screen: "PartnerPublicProfile",
        params: {
          workerId: wid,
          workerName: bid.workerName,
          jobId,
          bidId: bid.id,
          bidQuoteVnd: bid.quoteAmount,
          providerKind: job?.providerType,
        },
      });
    },
    [navigation, jobId, job?.providerType, t],
  );

  const confirmBid = useCallback(
    async (bidId: string) => {
      setConfirmingBidId(bidId);
      try {
        await approveWorkerBid(jobId, bidId);
      } catch (e) {
        Alert.alert(t("common.castnow"), formatErrorMessage(e));
      } finally {
        setConfirmingBidId(null);
      }
    },
    [approveWorkerBid, jobId, t],
  );

  const onBack = () => {
    if (nav.canGoBack()) {
      nav.goBack();
      return;
    }
    goToActivity();
  };

  const addressLine = useMemo(() => {
    if (!job) return "";
    const detail = (localizeJobAddressDetail(job, locale) ?? "").trim();
    const label = (localizeJobAddressLabel(job, locale) || job.city || "").trim();
    if (detail.length > 0) return detail;
    return label;
  }, [job, locale]);

  const serviceTitle = job ? localizeJobServiceTitle(job, locale) : "";

  if (!job) {
    return (
      <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
        <View style={s.missingWrap}>
          <Text style={s.missingTitle}>{t("booking.castingSeeking.jobMissingTitle")}</Text>
          <Pressable style={s.secondaryBtn} onPress={goToActivity}>
            <Text style={s.secondaryBtnText}>{t("booking.castingSeeking.goActivity")}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const budgetLabel =
    job.budgetTotal != null && job.budgetTotal > 0 ? t("activity.budget", { amount: money(job.budgetTotal) }) : null;
  const budgetTotal = job.budgetTotal != null && job.budgetTotal > 0 ? job.budgetTotal : 0;

  return (
    <View style={s.root}>
      <LinearGradient
        colors={[bookingTheme.colors.accent, bookingTheme.colors.primary, bookingTheme.colors.primarySoft]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.heroGrad, { paddingTop: insets.top + 12 }]}
      >
        <View style={s.heroRow}>
          <Pressable style={s.heroBack} onPress={onBack} hitSlop={12} accessibilityRole="button">
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.heroTitle}>{t("booking.castingSeeking.manageTitle")}</Text>
            <Text style={s.heroSub}>{t("booking.castingSeeking.manageSubtitle")}</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[s.scrollInner, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.jobCard, bookingShadow]}>
          <View style={s.jobCardHeader}>
            <View style={s.jobIconCircle}>
              <Ionicons name="videocam-outline" size={22} color={bookingTheme.colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.jobTitle} numberOfLines={2}>
                {serviceTitle}
              </Text>
              <Text style={s.jobCode}>{t("booking.castingSeeking.orderCode", { code: displayCode })}</Text>
            </View>
            <View style={s.statusPill}>
              <Text style={s.statusPillText} numberOfLines={1}>
                {jobStatusLabel(job, t)}
              </Text>
            </View>
          </View>

          <View style={s.metaRow}>
            <Ionicons name="pricetags-outline" size={16} color={bookingTheme.colors.textSecondary} />
            <Text style={s.metaText}>
              {t("booking.castingSeeking.metaBids", { count: jobBids.length })}
            </Text>
          </View>
          <View style={s.metaRow}>
            <Ionicons name="calendar-outline" size={16} color={bookingTheme.colors.textSecondary} />
            <Text style={s.metaText} numberOfLines={2}>
              {t("booking.castingSeeking.metaSchedule", { schedule: job.schedule, city: job.city })}
            </Text>
          </View>
          {budgetLabel ? (
            <View style={s.metaRow}>
              <Ionicons name="wallet-outline" size={16} color={bookingTheme.colors.textSecondary} />
              <Text style={s.metaText}>{budgetLabel}</Text>
            </View>
          ) : null}
          {addressLine.length > 0 ? (
            <View style={s.metaRow}>
              <Ionicons name="location-outline" size={16} color={bookingTheme.colors.textSecondary} />
              <Text style={s.metaText} numberOfLines={2}>
                {addressLine}
              </Text>
            </View>
          ) : null}

          <View style={s.mapWrap}>
            <LocationMapPreview latitude={mapLat} longitude={mapLng} height={128} />
          </View>

          <View style={s.bidsBlock}>
            <Text style={s.bidsBlockTitle}>{t("booking.castingSeeking.bidsSection")}</Text>
            {jobBids.length === 0 ? (
              <View style={s.bidsEmptyInline}>
                <Ionicons name="hourglass-outline" size={36} color={bookingTheme.colors.textSecondary} />
                <Text style={s.bidsEmptyText}>{t("booking.castingSeeking.noBidsYet")}</Text>
              </View>
            ) : (
              jobBids.map((bid) => {
                const savingsHint =
                  budgetTotal > 0 && bid.quoteAmount < budgetTotal
                    ? t("activity.savings", { amount: money(budgetTotal - bid.quoteAmount) })
                    : null;
                return (
                  <SheetBidCard
                    key={bid.id}
                    bid={bid}
                    quoteLabel={t("booking.castingSeeking.quoteLabel")}
                    introLabel={t("booking.castingSeeking.introLabel")}
                    showActions={job.status === "open"}
                    confirmingBidId={confirmingBidId}
                    chatLabel={t("activity.bidMessage")}
                    confirmLabel={t("activity.approveBid")}
                    savingsHint={savingsHint}
                    profileLinkLabel={t("activity.viewPartnerProfile")}
                    onOpenProfile={() => openPartnerPublicProfile(bid)}
                    onChat={() => openChatWithWorker(bid.workerId)}
                    onConfirm={() => void confirmBid(bid.id)}
                  />
                );
              })
            )}
          </View>
        </View>

        <Pressable onPress={goToActivity} style={s.linkRow}>
          <Text style={s.linkText}>{t("booking.castingSeeking.linkActivity")}</Text>
          <Ionicons name="open-outline" size={16} color={bookingTheme.colors.primary} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: bookingTheme.colors.background },
  safe: { flex: 1, backgroundColor: bookingTheme.colors.background },
  heroGrad: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  heroBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  heroSub: { marginTop: 6, color: "rgba(255,255,255,0.9)", fontSize: 13, lineHeight: 18 },
  scroll: { flex: 1 },
  scrollInner: { paddingHorizontal: 16, paddingTop: 16 },
  jobCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.border,
  },
  jobCardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  jobIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: bookingTheme.colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
  },
  jobTitle: { fontSize: 17, fontWeight: "800", color: bookingTheme.colors.text },
  jobCode: { marginTop: 4, fontSize: 12, fontWeight: "600", color: bookingTheme.colors.textSecondary },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: bookingTheme.colors.surfaceSoft,
    borderWidth: 1,
    borderColor: bookingTheme.colors.primarySoft,
    maxWidth: "36%",
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: bookingTheme.colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.2,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  metaText: { flex: 1, fontSize: 14, color: bookingTheme.colors.text, fontWeight: "500" },
  mapWrap: {
    marginTop: 14,
    borderRadius: bookingTheme.radius.md,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: bookingTheme.colors.border,
  },
  bidsBlock: { marginTop: 16, gap: 12 },
  bidsBlockTitle: { fontSize: 15, fontWeight: "800", color: bookingTheme.colors.text, letterSpacing: -0.2 },
  bidsEmptyInline: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 8,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: bookingTheme.colors.surfaceSoft,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    gap: 10,
  },
  bidsEmptyText: {
    fontSize: 13,
    color: bookingTheme.colors.textSecondary,
    textAlign: "center",
    lineHeight: 19,
    fontWeight: "600",
  },
  linkRow: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  linkText: { fontSize: 14, fontWeight: "700", color: bookingTheme.colors.primary },
  bidSheetCard: {
    backgroundColor: bookingTheme.colors.surfaceSoft,
    borderRadius: bookingTheme.radius.md,
    padding: 14,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.primarySoft,
  },
  bidSheetTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  bidAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: bookingTheme.colors.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  bidAvatarImg: { width: 48, height: 48, borderRadius: 24 },
  bidAvatarTxt: { fontSize: 16, fontWeight: "800", color: bookingTheme.colors.primary },
  bidSheetMid: { flex: 1, minWidth: 0 },
  bidSheetName: { fontSize: 16, fontWeight: "800", color: bookingTheme.colors.text },
  bidProfileLink: { marginTop: 4, fontSize: 12, fontWeight: "700", color: bookingTheme.colors.primary },
  bidSheetMeta: { marginTop: 2, fontSize: 12, color: bookingTheme.colors.textSecondary, fontWeight: "600" },
  bidSheetPriceCol: { alignItems: "flex-end" },
  bidSheetPriceLabel: { fontSize: 11, fontWeight: "700", color: bookingTheme.colors.textSecondary },
  bidSheetPrice: { marginTop: 2, fontSize: 16, fontWeight: "900", color: bookingTheme.colors.primary },
  bidSavingsHint: { marginTop: 8, fontSize: 13, fontWeight: "700", color: "#059669" },
  bidSheetIntro: { marginTop: 10, fontSize: 13, color: bookingTheme.colors.text, lineHeight: 19 },
  bidActionsRow: { marginTop: 12, flexDirection: "row", gap: 10 },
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
  bidMsgOutlineText: { fontWeight: "800", fontSize: 13, color: bookingTheme.colors.primary },
  bidConfirmSolid: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: bookingTheme.colors.primary,
  },
  bidConfirmSolidDisabled: { opacity: 0.55 },
  bidConfirmSolidText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  missingWrap: { flex: 1, padding: 24, justifyContent: "center" },
  missingTitle: { fontSize: 16, color: bookingTheme.colors.text, textAlign: "center", marginBottom: 20 },
  secondaryBtn: {
    alignSelf: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.surface,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
  },
  secondaryBtnText: { fontWeight: "700", color: bookingTheme.colors.primary },
});

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { useMarketplace } from "../contexts/MarketplaceContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { fetchPartnerPublicProfile, type PartnerPublicProfileData } from "../lib/supabaseService";
import { isSupabaseConfigured } from "../lib/supabase";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  card: castnowCustomer.card,
  canvas: castnowCustomer.canvas,
  primary: castnowCustomer.primary,
  line: "#E2E8F0",
  heroBg: "#E3F2FD",
  ctaYellow: "#FFC107",
  ctaYellowText: "#1A1A1A",
  priceGreen: "#0D9488",
  star: "#F59E0B",
};

const money = (n: number) =>
  `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(n))} đ`;

const winW = Dimensions.get("window").width;
const GRID_GAP = 10;
const GRID_PAD = 16;
const CELL = (winW - GRID_PAD * 2 - GRID_GAP) / 2;

function StarRow({ rating }: { rating: number }) {
  const full = Math.min(5, Math.max(0, Math.round(rating)));
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Ionicons key={i} name={i < full ? "star" : "star-outline"} size={16} color={C.star} />
      ))}
    </View>
  );
}

export default function PartnerPublicProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const route = useRoute<RouteProp<AccountStackParamList, "PartnerPublicProfile">>();
  const { jobs, approveWorkerBid } = useMarketplace();

  const params = route.params;
  const workerId = params?.workerId?.trim() ?? "";
  const workerNameParam = params?.workerName?.trim() ?? "";
  const bidQuoteVnd = params?.bidQuoteVnd;
  const jobId = params?.jobId?.trim();
  const bidId = params?.bidId?.trim();
  const providerKindParam = params?.providerKind;

  const [remote, setRemote] = useState<PartnerPublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!workerId) {
      setLoading(false);
      return;
    }
    if (!isSupabaseConfigured) {
      setRemote(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const row = await fetchPartnerPublicProfile(workerId);
      setRemote(row);
    } catch {
      setRemote(null);
    } finally {
      setLoading(false);
    }
  }, [workerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const displayName = (remote?.displayName || workerNameParam).trim() || t("partnerPublic.fallbackName");
  const avatarUrl = remote?.avatarUrl?.trim();
  const rating = remote?.rating ?? 5;
  const isVerified = remote?.isVerified ?? false;
  const albumUrls = remote?.workPortfolioUrls ?? [];

  const job = useMemo(() => (jobId ? jobs.find((j) => j.id === jobId) : undefined), [jobId, jobs]);
  const providerKind = providerKindParam ?? job?.providerType ?? "model";

  const completionStats = useMemo(() => {
    const mine = jobs.filter(
      (j) =>
        j.assignedWorkerId === workerId &&
        (j.status === "assigned" || j.status === "completed" || j.status === "awaiting_partner_fee"),
    );
    const done = jobs.filter((j) => j.assignedWorkerId === workerId && j.status === "completed").length;
    const total = mine.length;
    if (total === 0) return { pct: null as number | null, booked: 0 };
    return { pct: Math.round((100 * done) / total), booked: total };
  }, [jobs, workerId]);

  const orderCount = Math.max(remote?.totalJobs ?? 0, completionStats.booked);
  const completionPct = completionStats.pct;

  const canConfirmBid =
    !!jobId &&
    !!bidId &&
    job?.status === "open" &&
    typeof bidQuoteVnd === "number" &&
    bidQuoteVnd > 0;

  const confirmCtaLabel =
    providerKind === "photographer"
      ? t("partnerPublic.ctaConfirmPhotographer")
      : t("partnerPublic.ctaConfirmModel");

  const onConfirmPartner = async () => {
    if (!jobId || !bidId) return;
    try {
      await approveWorkerBid(jobId, bidId);
      Alert.alert(t("partnerPublic.confirmOkTitle"), t("partnerPublic.confirmOkBody"), [
        { text: t("common.ok"), onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : t("partnerPublic.confirmFail"));
    }
  };

  if (!workerId || !workerNameParam) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) }]}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t("partnerPublic.title")}
          </Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={{ padding: 20 }}>
          <Text style={styles.mutedBlock}>{t("partnerPublic.missingParams")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const footerReserve = 112 + insets.bottom;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) }]}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t("partnerPublic.title")}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: footerReserve }]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroCard}>
              <View style={styles.avatarWrap}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                ) : (
                  <MaterialCommunityIcons name="account" size={44} color="#94A3B8" />
                )}
              </View>
              <Text style={styles.name}>{displayName.toUpperCase()}</Text>
              <View style={styles.ratingVerifyRow}>
                <StarRow rating={rating} />
                <Text style={styles.ratingNum}>{rating.toFixed(1)}</Text>
                {isVerified ? (
                  <View style={styles.verifiedPill}>
                    <Ionicons name="checkmark-circle" size={14} color="#1D4ED8" />
                    <Text style={styles.verifiedText}>{t("partnerPublic.verified")}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statCell}>
                  <Ionicons name="cube-outline" size={18} color={C.primary} />
                  <Text style={styles.statValue}>{orderCount}</Text>
                  <Text style={styles.statLabel}>{t("partnerPublic.statOrders")}</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#16A34A" />
                  <Text style={styles.statValue}>
                    {completionPct != null ? `${completionPct}%` : "—"}
                  </Text>
                  <Text style={styles.statLabel}>{t("partnerPublic.statCompletedRate")}</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Ionicons name="time-outline" size={18} color="#2563EB" />
                  <Text style={styles.statValue}>—</Text>
                  <Text style={styles.statLabel}>{t("partnerPublic.statResponse")}</Text>
                </View>
              </View>
            </View>

            <View style={styles.ratingCard}>
              <Text style={styles.ratingBig}>{rating.toFixed(1)}</Text>
              <View style={{ alignItems: "center", gap: 4 }}>
                <StarRow rating={rating} />
                <Text style={styles.ratingHint}>{t("partnerPublic.ratingHintRecruiter")}</Text>
              </View>
            </View>

            <View style={styles.albumHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                <Ionicons name="images-outline" size={22} color={C.primary} />
                <View>
                  <Text style={styles.albumTitle}>{t("partnerPublic.portfolioTitle")}</Text>
                  <Text style={styles.albumSub}>{t("partnerPublic.portfolioSubRecruiter")}</Text>
                </View>
              </View>
              <View style={styles.albumCountPill}>
                <Ionicons name="person-outline" size={14} color={C.muted} />
                <Text style={styles.albumCountText}>{albumUrls.length}</Text>
              </View>
            </View>

            {albumUrls.length === 0 ? (
              <View style={styles.emptyAlbum}>
                <Ionicons name="image-outline" size={36} color="#CBD5E1" />
                <Text style={styles.emptyAlbumText}>{t("partnerPublic.portfolioEmpty")}</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {albumUrls.map((uri) => (
                  <Pressable key={uri} style={styles.gridCell}>
                    <Image source={{ uri }} style={styles.gridImage} resizeMode="cover" />
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            {typeof bidQuoteVnd === "number" && bidQuoteVnd > 0 ? (
              <View style={styles.priceBar}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="wallet-outline" size={18} color="#0369A1" />
                  <Text style={styles.priceLabel}>{t("partnerPublic.finalPriceLabel")}</Text>
                  <Ionicons name="information-circle-outline" size={16} color="#64748B" />
                </View>
                <Text style={styles.priceValue}>{money(bidQuoteVnd)}</Text>
              </View>
            ) : (
              <View style={styles.priceBar}>
                <Text style={styles.priceLabelMuted}>{t("partnerPublic.noBidPrice")}</Text>
              </View>
            )}
            <Pressable
              style={[styles.ctaBtn, !canConfirmBid && styles.ctaBtnDisabled]}
              disabled={!canConfirmBid}
              onPress={() => void onConfirmPartner()}
            >
              <Ionicons name="calendar-outline" size={20} color={C.ctaYellowText} />
              <Text style={styles.ctaText}>{confirmCtaLabel}</Text>
            </Pressable>
            {!canConfirmBid && jobId ? (
              <Text style={styles.ctaHint}>
                {job?.status !== "open"
                  ? t("partnerPublic.ctaDisabledNotOpen")
                  : !bidId
                    ? t("partnerPublic.ctaDisabledNoBid")
                    : t("partnerPublic.ctaDisabledGeneric")}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingBottom: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: C.text },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  scroll: { paddingHorizontal: GRID_PAD, paddingTop: 14, gap: 14 },
  mutedBlock: { fontSize: 14, color: C.muted, fontWeight: "600", lineHeight: 20 },

  heroCard: {
    backgroundColor: C.heroBg,
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(25, 118, 210, 0.15)",
  },
  avatarWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFF",
  },
  avatarImg: { width: 88, height: 88, borderRadius: 44 },
  name: {
    marginTop: 12,
    fontSize: 17,
    fontWeight: "900",
    color: C.text,
    textAlign: "center",
    letterSpacing: 0.3,
  },
  ratingVerifyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  ratingNum: { fontSize: 14, fontWeight: "800", color: C.text },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: { fontSize: 11, fontWeight: "800", color: "#1D4ED8" },

  statsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    width: "100%",
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(15, 23, 42, 0.08)",
  },
  statCell: { flex: 1, alignItems: "center", gap: 4 },
  statDivider: { width: 1, backgroundColor: "rgba(15, 23, 42, 0.08)" },
  statValue: { fontSize: 16, fontWeight: "900", color: C.text },
  statLabel: { fontSize: 10, fontWeight: "700", color: C.muted, textAlign: "center" },

  ratingCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  ratingBig: { fontSize: 36, fontWeight: "900", color: C.text, minWidth: 56 },
  ratingHint: { fontSize: 12, color: C.muted, fontWeight: "600", textAlign: "center" },

  albumHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  albumTitle: { fontSize: 16, fontWeight: "900", color: C.text },
  albumSub: { fontSize: 12, color: C.muted, fontWeight: "600", marginTop: 2 },
  albumCountPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  albumCountText: { fontSize: 13, fontWeight: "800", color: C.text },

  emptyAlbum: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  emptyAlbumText: { fontSize: 13, color: C.muted, fontWeight: "600", textAlign: "center", lineHeight: 19 },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
  },
  gridCell: {
    width: CELL,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#E2E8F0",
  },
  gridImage: { width: "100%", aspectRatio: 1 },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  priceBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.heroBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  priceLabel: { fontSize: 14, fontWeight: "800", color: "#0369A1" },
  priceLabelMuted: { fontSize: 13, fontWeight: "600", color: C.muted },
  priceValue: { fontSize: 17, fontWeight: "900", color: C.priceGreen },
  ctaBtn: {
    height: 52,
    borderRadius: 12,
    backgroundColor: C.ctaYellow,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaBtnDisabled: { opacity: 0.45 },
  ctaText: { fontSize: 16, fontWeight: "900", color: C.ctaYellowText },
  ctaHint: {
    marginTop: 8,
    fontSize: 11,
    color: C.muted,
    textAlign: "center",
    fontWeight: "600",
  },
});

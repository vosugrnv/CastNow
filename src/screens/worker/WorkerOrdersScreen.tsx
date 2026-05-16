import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";

import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useUser } from "../../contexts/UserContext";
import { useCustomerIdsBlockingWorker } from "../../hooks/useCustomerIdsBlockingWorker";
import { updateWorkerLiveLocation } from "../../lib/supabaseService";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";
import type { WorkerStackNavigationProp } from "../../navigation/workerStackTypes";

const CITY_CENTER: Record<string, { lat: number; lng: number }> = {
  "Hà Nội": { lat: 21.0278, lng: 105.8342 },
  "TP.HCM": { lat: 10.7769, lng: 106.7009 },
  "Đà Nẵng": { lat: 16.0471, lng: 108.2068 },
};

const toRad = (d: number) => (d * Math.PI) / 180;
const distanceKm = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
};

type Tab = "new" | "assigned" | "done";

const tabs: { id: Tab; label: string }[] = [
  { id: "new", label: "Việc mới" },
  { id: "assigned", label: "Đã chốt" },
  { id: "done", label: "Hoàn thành" },
];

export default function WorkerOrdersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerTabsRoot">>();
  const { user } = useUser();
  const { jobs, bids, submitBid } = useMarketplace();
  const blockedCustomerIds = useCustomerIdsBlockingWorker(user?.authUid);

  const [activeTab, setActiveTab] = useState<Tab>("new");
  const [quoteMap, setQuoteMap] = useState<Record<string, string>>({});
  const [introMap, setIntroMap] = useState<Record<string, string>>({});
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const workerId = user?.authUid ?? "";
  const workerName = user?.displayName?.trim() || "Partner CastNow";
  const workerCity = user?.workingCity?.trim() || user?.selectedCity?.trim() || "Hà Nội";
  const workerGeo = CITY_CENTER[workerCity];

  useEffect(() => {
    if (!user?.authUid || !workerGeo) return;
    updateWorkerLiveLocation({
      workerId: user.authUid,
      city: workerCity,
      lat: workerGeo.lat,
      lng: workerGeo.lng,
    }).catch(() => {});
  }, [user?.authUid, workerCity, workerGeo]);

  const openJobs = useMemo(
    () =>
      jobs.filter((job) => {
        if (job.status !== "open") return false;
        if (job.customerId && blockedCustomerIds.has(job.customerId)) return false;
        if (
          workerGeo &&
          typeof job.lat === "number" &&
          typeof job.lng === "number" &&
          distanceKm(workerGeo.lat, workerGeo.lng, job.lat, job.lng) <= 20
        ) {
          return true;
        }
        return job.city.toLowerCase() === workerCity.toLowerCase();
      }),
    [jobs, workerCity, workerGeo, blockedCustomerIds],
  );

  const assignedJobs = useMemo(
    () => jobs.filter((job) => job.status === "assigned" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const doneJobs = useMemo(
    () => jobs.filter((job) => job.status === "completed" && job.assignedWorkerId === workerId),
    [jobs, workerId],
  );

  const visibleJobs = activeTab === "new" ? openJobs : activeTab === "assigned" ? assignedJobs : doneJobs;

  const bidCountForJob = (jobId: string) => bids.filter((b) => b.jobId === jobId).length;
  const myBidForJob = (jobId: string) =>
    bids.find((b) => b.jobId === jobId && b.workerId === workerId);

  /** Trả về giá thấp nhất hiện tại (loại bid của chính worker này) — null nếu chưa có. */
  const lowestRivalBid = (jobId: string): number | null => {
    const rivals = bids.filter((b) => b.jobId === jobId && b.workerId !== workerId);
    if (rivals.length === 0) return null;
    return Math.min(...rivals.map((b) => b.quoteAmount));
  };

  /** Định dạng số nhập với dấu phân tách hàng nghìn (giữ giá trị string trong state). */
  const formatQuoteInput = (raw: string): string => {
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) return "";
    return Number(digits).toLocaleString("vi-VN");
  };

  const sendBid = async (jobId: string, jobBudget?: number) => {
    if (!workerId) {
      Alert.alert("Partner", "Vui lòng đăng nhập để báo giá.");
      return;
    }
    const quote = Number((quoteMap[jobId] || "").replace(/[^\d]/g, ""));
    if (!quote || quote <= 0) {
      Alert.alert("Partner", "Vui lòng nhập giá chào hợp lệ.");
      return;
    }
    const intro = introMap[jobId]?.trim() ?? "";
    if (intro.length < 10) {
      Alert.alert(
        "Giới thiệu chưa đủ",
        "Hãy viết ít nhất 10 ký tự giới thiệu bản thân & phương án làm việc để khách dễ chọn.",
      );
      return;
    }
    if (jobBudget && jobBudget > 0 && quote > jobBudget * 1.5) {
      Alert.alert(
        "Giá vượt ngân sách",
        `Ngân sách khách: ${formatVnd(jobBudget)}. Giá bạn chào (${formatVnd(quote)}) đang cao hơn 50% — khách rất khó chốt. Vẫn gửi?`,
        [
          { text: "Sửa lại", style: "cancel" },
          { text: "Vẫn gửi", onPress: () => doSubmit(jobId, quote, intro) },
        ],
      );
      return;
    }
    await doSubmit(jobId, quote, intro);
  };

  const doSubmit = async (jobId: string, quote: number, intro: string) => {
    await submitBid({
      jobId,
      workerId,
      workerName,
      workerCity,
      quoteAmount: quote,
      introMessage: intro,
    });
    Alert.alert("Thành công", "Đã gửi chào giá cho khách hàng.");
    setExpandedJobId(null);
  };

  const emptyLabel =
    activeTab === "new"
      ? "Không có việc phù hợp gần bạn"
      : activeTab === "assigned"
      ? "Chưa có việc đã chốt"
      : "Chưa có việc hoàn thành";

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[C.primaryDeep, C.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <View style={styles.heroTopRow}>
          <Text style={styles.heroTitle}>Quản lý đơn</Text>
          <Pressable
            style={styles.filterBtn}
            onPress={() => navigation.navigate("WorkerOrdersFilter" as never)}
          >
            <Ionicons name="options-outline" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
        <Text style={styles.heroSub}>
          Khách tại {workerCity} đăng việc sẽ hiện tại đây — bạn có thể chào giá và chat ngay.
        </Text>

        <View style={styles.tabsWrap}>
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            const count =
              tab.id === "new"
                ? openJobs.length
                : tab.id === "assigned"
                ? assignedJobs.length
                : doneJobs.length;
            return (
              <Pressable
                key={tab.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                {count > 0 ? (
                  <View style={[styles.tabBadge, active && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, active && styles.tabBadgeTextActive]}>
                      {count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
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
            <Text style={styles.emptySub}>
              Mở định vị & trạng thái online để nhận nhiều việc hơn.
            </Text>
          </View>
        ) : (
          visibleJobs.map((job) => {
            const myBid = myBidForJob(job.id);
            const expanded = expandedJobId === job.id;
            const approvedBid = bids.find((b) => b.id === job.selectedBidId);
            const isDone = activeTab === "done";
            const isAssigned = activeTab === "assigned";

            return (
              <View key={job.id} style={[styles.orderCard, workerShadowSoft]}>
                <View style={styles.orderTopRow}>
                  <View style={styles.orderIconWrap}>
                    <MaterialCommunityIcons
                      name="briefcase-variant-outline"
                      size={20}
                      color={C.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderService} numberOfLines={1}>
                      {job.serviceTitle}
                    </Text>
                    <Text style={styles.orderId}>
                      Mã đơn: {job.id.slice(0, 10).toUpperCase()}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusChip,
                      isAssigned && styles.statusChipAssigned,
                      isDone && styles.statusChipDone,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        isAssigned && styles.statusChipAssignedText,
                        isDone && styles.statusChipDoneText,
                      ]}
                    >
                      {isDone ? "Hoàn thành" : isAssigned ? "Đã chốt" : "Đang mở"}
                    </Text>
                  </View>
                </View>

                <View style={styles.orderBody}>
                  <View style={styles.orderRow}>
                    <Ionicons name="person-outline" size={13} color={C.textMuted} />
                    <Text style={styles.orderRowText}>{job.customerName}</Text>
                  </View>
                  <View style={styles.orderRow}>
                    <Ionicons name="location-outline" size={13} color={C.textMuted} />
                    <Text style={styles.orderRowText} numberOfLines={1}>
                      {job.addressLabel || job.city}
                    </Text>
                  </View>
                  <View style={styles.orderRow}>
                    <Ionicons name="time-outline" size={13} color={C.textMuted} />
                    <Text style={styles.orderRowText}>{job.schedule}</Text>
                  </View>
                </View>

                <View style={styles.orderFooter}>
                  {isAssigned || isDone ? (
                    <Text style={styles.amountText}>
                      {formatVnd(approvedBid?.quoteAmount ?? 0)}
                    </Text>
                  ) : (
                    <Text style={styles.bidCountText}>
                      {bidCountForJob(job.id)} thợ đã chào giá
                      {myBid ? ` · bạn: ${formatVnd(myBid.quoteAmount)}` : ""}
                    </Text>
                  )}

                  {activeTab === "new" ? (
                    <Pressable
                      style={styles.primaryBtn}
                      onPress={() =>
                        setExpandedJobId((current) => (current === job.id ? null : job.id))
                      }
                    >
                      <Text style={styles.primaryBtnText}>
                        {myBid ? "Cập nhật giá" : "Chào giá"}
                      </Text>
                      <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
                    </Pressable>
                  ) : isAssigned ? (
                    <Pressable style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnText}>Chat khách</Text>
                      <Ionicons name="chatbubble-outline" size={13} color="#FFFFFF" />
                    </Pressable>
                  ) : (
                    <View style={[styles.primaryBtn, styles.primaryBtnMuted]}>
                      <Ionicons name="checkmark" size={13} color={C.primaryDeep} />
                      <Text style={[styles.primaryBtnText, { color: C.primaryDeep }]}>
                        Đã xong
                      </Text>
                    </View>
                  )}
                </View>

                {activeTab === "new" && expanded ? (
                  <View style={styles.bidForm}>
                    {/* Tham chiếu ngân sách & đối thủ — giúp worker chào giá cạnh tranh */}
                    {(job.budgetTotal && job.budgetTotal > 0) || lowestRivalBid(job.id) != null ? (
                      <View style={styles.bidRefBox}>
                        {job.budgetTotal && job.budgetTotal > 0 ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="wallet-outline" size={14} color={C.primaryDeep} />
                            <Text style={styles.bidRefText}>
                              Ngân sách khách:{" "}
                              <Text style={styles.bidRefValue}>{formatVnd(job.budgetTotal)}</Text>
                            </Text>
                          </View>
                        ) : null}
                        {lowestRivalBid(job.id) != null ? (
                          <View style={styles.bidRefRow}>
                            <Ionicons name="trending-down" size={14} color="#B91C1C" />
                            <Text style={styles.bidRefText}>
                              Đối thủ thấp nhất:{" "}
                              <Text style={[styles.bidRefValue, { color: "#B91C1C" }]}>
                                {formatVnd(lowestRivalBid(job.id) as number)}
                              </Text>
                              {" · "}
                              <Text style={styles.bidRefHint}>
                                chào thấp hơn để tăng cơ hội
                              </Text>
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    <Text style={styles.bidFormLabel}>Giá chào của bạn (VND)</Text>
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
                          ? `Ví dụ: ${Math.round(job.budgetTotal * 0.9).toLocaleString("vi-VN")}`
                          : "Ví dụ: 2.800.000"
                      }
                      placeholderTextColor={C.textSubtle}
                      keyboardType="numeric"
                      style={styles.bidInput}
                    />
                    <Text style={styles.bidFormLabel}>Giới thiệu bản thân & phương án</Text>
                    <TextInput
                      value={introMap[job.id] ?? myBid?.introMessage ?? ""}
                      onChangeText={(val) =>
                        setIntroMap((prev) => ({ ...prev, [job.id]: val }))
                      }
                      placeholder="VD: Em là mẫu freelance 3 năm, có portfolio lookbook, đảm bảo có mặt đúng lịch..."
                      placeholderTextColor={C.textSubtle}
                      multiline
                      maxLength={400}
                      style={[styles.bidInput, styles.bidInputMulti]}
                    />
                    <Text style={styles.bidHint}>
                      Khách sẽ chọn dựa trên giá & giới thiệu — viết rõ điểm mạnh để có lợi thế.
                    </Text>
                    <Pressable
                      style={styles.submitBtn}
                      onPress={() => sendBid(job.id, job.budgetTotal)}
                    >
                      <Ionicons name="cash-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.submitBtnText}>
                        {myBid ? "Cập nhật chào giá" : "Gửi chào giá"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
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
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  filterBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroSub: {
    marginTop: 6,
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
  },

  tabsWrap: {
    marginTop: 18,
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
  tabBadge: {
    minWidth: 20,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeActive: { backgroundColor: C.primaryFaint },
  tabBadgeText: { color: "#FFFFFF", fontWeight: "800", fontSize: 10 },
  tabBadgeTextActive: { color: C.primary },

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
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  orderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  orderIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  orderService: { color: C.text, fontSize: 14, fontWeight: "800" },
  orderId: { color: C.textMuted, fontSize: 11, marginTop: 2, fontWeight: "600" },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: C.accentSoft,
  },
  statusChipAssigned: { backgroundColor: "#DBEAFE" },
  statusChipDone: { backgroundColor: "#DCFCE7" },
  statusChipText: { color: "#B45309", fontSize: 10, fontWeight: "800" },
  statusChipAssignedText: { color: "#1D4ED8" },
  statusChipDoneText: { color: "#166534" },

  orderBody: {
    marginTop: 12,
    gap: 5,
  },
  orderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  orderRowText: { color: C.textMuted, fontSize: 12, fontWeight: "600", flex: 1 },

  orderFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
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
  bidHint: {
    marginTop: 2,
    color: C.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontStyle: "italic",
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
  submitBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});

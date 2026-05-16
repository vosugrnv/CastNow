import React, { useMemo, useState } from "react";
import {
  Alert,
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
import { useUser } from "../contexts/UserContext";
import { useMarketplace } from "../contexts/MarketplaceContext";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  addCustomerBlockedWorker,
  addCustomerFavoriteWorker,
} from "../lib/supabaseService";
import { bookingShadow, bookingTheme } from "../theme/bookingTheme";

function isUuid(v: string | undefined): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function normalizeWorkerProfileId(raw: string | undefined): string {
  if (!raw) return "";
  if (raw.startsWith("worker-")) return raw.slice("worker-".length);
  return raw;
}

const statusMap: Record<"open" | "assigned" | "completed", { label: string; bg: string; color: string }> = {
  open: {
    label: "Đang nhận chào giá",
    bg: "#F5F3FF",
    color: "#5B21B6",
  },
  assigned: {
    label: "Đã chốt mẫu ảnh",
    bg: "#EDE9FE",
    color: "#6D28D9",
  },
  completed: {
    label: "Đã hoàn thành",
    bg: "#E0E7FF",
    color: bookingTheme.colors.primary,
  },
};

const money = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)} đ`;

export default function ActivityScreen() {
  const { user } = useUser();
  const { jobs, bids, messages, invoices, approveWorkerBid, sendMessage, completeJobAsCustomer } = useMarketplace();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeWorkerId, setActiveWorkerId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const customerName = user?.displayName?.trim() || "Khách hàng";
  const customerUid = user?.authUid ?? "";

  const customerJobs = useMemo(() => {
    if (isUuid(customerUid)) {
      const own = jobs.filter((job) => job.customerId === customerUid);
      if (own.length > 0) {
        return [...own].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      }
    }
    const ownJobs = jobs.filter((job) => job.customerName === customerName);
    const source = ownJobs.length > 0 ? ownJobs : jobs;
    return [...source].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [customerName, customerUid, jobs]);

  const activeJob = useMemo(
    () => customerJobs.find((job) => job.id === activeJobId) ?? null,
    [customerJobs, activeJobId],
  );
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
  const activeMessages = useMemo(
    () =>
      messages.filter(
        (msg) =>
          msg.jobId === activeJobId && (!activeWorkerId || msg.workerId === activeWorkerId),
      ),
    [messages, activeJobId, activeWorkerId],
  );

  const activeJobDisplayBudget = useMemo(() => {
    if (!activeJob) return 0;
    const inv = invoices.find((item) => item.jobId === activeJob.id);
    if (activeJob.budgetTotal != null && activeJob.budgetTotal > 0) return activeJob.budgetTotal;
    if (inv && inv.amount > 0) return inv.amount;
    return 0;
  }, [activeJob, invoices]);

  const postCount = customerJobs.length;
  const openCount = customerJobs.filter((item) => item.status === "open").length;
  const assignedCount = customerJobs.filter((item) => item.status === "assigned").length;

  const openJobDialog = (jobId: string) => {
    setActiveJobId(jobId);
    const firstBid = bids.find((item) => item.jobId === jobId);
    setActiveWorkerId(firstBid?.workerId ?? null);
  };

  const sendCustomerMessage = async () => {
    if (!activeJobId || !activeWorkerId) return;
    const text = draft.trim();
    if (!text) return;
    await sendMessage({
      jobId: activeJobId,
      workerId: activeWorkerId,
      senderRole: "customer",
      senderName: customerName,
      text,
    });
    setDraft("");
  };

  const workerIdForActions = normalizeWorkerProfileId(activeJob?.assignedWorkerId);
  const canLinkWorker =
    isUuid(customerUid) && isUuid(workerIdForActions) && isSupabaseConfigured;

  const onFavoriteWorker = () => {
    if (!canLinkWorker) {
      Alert.alert("CastNow", "Cần đăng nhập và đồng bộ Supabase để lưu mẫu ảnh yêu thích.");
      return;
    }
    addCustomerFavoriteWorker(customerUid, workerIdForActions)
      .then(() => Alert.alert("Đã lưu", "Mẫu ảnh đã được thêm vào danh sách yêu thích."))
      .catch(() => Alert.alert("Lỗi", "Chưa lưu được. Thử lại sau."));
  };

  const onBlockWorker = () => {
    if (!canLinkWorker) {
      Alert.alert("CastNow", "Cần đăng nhập và đồng bộ Supabase để chặn mẫu ảnh.");
      return;
    }
    Alert.alert(
      "Chặn mẫu ảnh?",
      "Mẫu này sẽ không thấy tin bạn đăng trong tương lai. Bạn có chắc?",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Chặn",
          style: "destructive",
          onPress: () => {
            addCustomerBlockedWorker(customerUid, workerIdForActions)
              .then(() => Alert.alert("Đã chặn", "Mẫu ảnh đã được thêm vào danh sách chặn."))
              .catch(() => Alert.alert("Lỗi", "Chưa chặn được. Thử lại sau."));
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
            <Text style={styles.title}>Hoạt động</Text>
            <Text style={styles.subtitle}>
              Theo dõi casting, chào giá từ mẫu ảnh và trao đổi với mẫu đã gửi chào giá.
            </Text>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{postCount}</Text>
            <Text style={styles.summaryLabel}>Tổng casting</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{openCount}</Text>
            <Text style={styles.summaryLabel}>Đang mở</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{assignedCount}</Text>
            <Text style={styles.summaryLabel}>Đã chốt mẫu</Text>
          </View>
        </View>

        {customerJobs.map((post) => {
          const status = statusMap[post.status];
          const bidCount = bids.filter((item) => item.jobId === post.id).length;
          const invoice = invoices.find((item) => item.jobId === post.id);
          const displayBudget =
            post.budgetTotal != null && post.budgetTotal > 0
              ? post.budgetTotal
              : invoice && invoice.amount > 0
                ? invoice.amount
                : 0;

          return (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.postTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.postTitle}>{post.serviceTitle}</Text>
                  <Text style={styles.postSub}>{post.addressLabel}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
              </View>

              {displayBudget > 0 ? (
                <View style={styles.infoRow}>
                  <Ionicons name="wallet-outline" size={16} color={bookingTheme.colors.textSecondary} />
                  <Text style={styles.infoText}>Ngân sách: {money(displayBudget)}</Text>
                </View>
              ) : null}

              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={16} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.infoText}>{post.addressDetail}</Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={16} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.infoText}>
                  {post.schedule} · {post.city}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons name="person-outline" size={16} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.infoText}>
                  {post.customerName} - {post.customerPhone}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons name="cash-outline" size={16} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.infoText}>{bidCount} mẫu đã chào giá</Text>
              </View>

              <Pressable style={styles.manageBtn} onPress={() => openJobDialog(post.id)}>
                <Text style={styles.manageBtnText}>
                  {post.status === "open" ? "Xem chào giá & chat với mẫu" : "Xem trao đổi"}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={!!activeJob} transparent animationType="slide" onRequestClose={() => setActiveJobId(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setActiveJobId(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{activeJob?.serviceTitle}</Text>
            <Text style={styles.modalSub}>
              Bạn có thể chat với mọi mẫu đã gửi chào giá trước khi chốt một người.
            </Text>
            {activeJobDisplayBudget > 0 ? (
              <Text style={styles.modalBudget}>Ngân sách: {money(activeJobDisplayBudget)}</Text>
            ) : null}

            {activeJobBids.length === 0 ? (
              <View style={styles.bidEmptyBox}>
                <Ionicons name="hourglass-outline" size={22} color={bookingTheme.colors.textSecondary} />
                <Text style={styles.bidEmptyTitle}>Chưa có mẫu ảnh chào giá</Text>
                <Text style={styles.bidEmptySub}>
                  Hãy đợi mẫu gửi chào giá kèm giới thiệu để bạn so sánh và chọn người phù hợp nhất.
                </Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bidRow}>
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
                    <Pressable
                      key={bid.id}
                      style={[styles.bidCard, isActive && styles.bidCardActive]}
                      onPress={() => setActiveWorkerId(bid.workerId)}
                    >
                      {isLowest ? (
                        <View style={styles.bidBadgeLowest}>
                          <Ionicons name="flash" size={11} color="#065F46" />
                          <Text style={styles.bidBadgeLowestText}>Rẻ nhất</Text>
                        </View>
                      ) : null}
                      <Text style={styles.bidWorker} numberOfLines={1}>
                        #{index + 1} · {bid.workerName}
                      </Text>
                      <Text style={styles.bidPrice}>{money(bid.quoteAmount)}</Text>

                      {activeJobDisplayBudget > 0 ? (
                        savings > 0 ? (
                          <Text style={[styles.bidDiff, styles.bidDiffSave]}>
                            Tiết kiệm {money(savings)}
                          </Text>
                        ) : overrun > 0 ? (
                          <Text style={[styles.bidDiff, styles.bidDiffOver]}>
                            Vượt ngân sách {money(overrun)}
                          </Text>
                        ) : (
                          <Text style={[styles.bidDiff, styles.bidDiffEqual]}>
                            Đúng ngân sách
                          </Text>
                        )
                      ) : null}

                      <Text style={styles.bidNoteLabel}>Giới thiệu:</Text>
                      <Text style={styles.bidNote} numberOfLines={4}>
                        {bid.introMessage || "(mẫu chưa viết giới thiệu)"}
                      </Text>

                      {activeJob?.status === "assigned" || activeJob?.status === "completed" ? (
                        <Text
                          style={[
                            styles.bidOutcome,
                            bid.approved ? styles.bidOutcomeWin : styles.bidOutcomeLose,
                          ]}
                        >
                          {bid.approved ? "Đã chốt mẫu ảnh" : "Ứng tuyển không thành công"}
                        </Text>
                      ) : null}
                      {activeJob?.status === "open" ? (
                        <Pressable
                          style={styles.approveBtn}
                          onPress={async () => {
                            await approveWorkerBid(bid.jobId, bid.id);
                            setActiveWorkerId(bid.workerId);
                          }}
                        >
                          <Text style={styles.approveBtnText}>Chốt mẫu ảnh này</Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <ScrollView style={styles.chatList} contentContainerStyle={styles.chatListContent}>
              {activeMessages.map((item) => (
                <View
                  key={item.id}
                  style={[styles.msgWrap, item.senderRole === "customer" && styles.msgWrapMine]}
                >
                  <View style={[styles.msgBubble, item.senderRole === "customer" && styles.msgBubbleMine]}>
                    <Text style={[styles.msgText, item.senderRole === "customer" && styles.msgTextMine]}>
                      {item.text}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            {activeJob?.status === "assigned" ? (
              <Pressable
                style={styles.completeJobBtn}
                onPress={() => {
                  if (!activeJob) return;
                  Alert.alert(
                    "Hoàn thành casting?",
                    "Casting sẽ chuyển sang đã hoàn thành.",
                    [
                      { text: "Hủy", style: "cancel" },
                      {
                        text: "Xác nhận",
                        onPress: () => completeJobAsCustomer(activeJob.id),
                      },
                    ],
                  );
                }}
              >
                <Ionicons name="checkmark-done-outline" size={20} color="#FFFFFF" />
                <Text style={styles.completeJobBtnText}>Xác nhận hoàn thành casting</Text>
              </Pressable>
            ) : null}

            {activeJob?.status === "completed" && activeJob.assignedWorkerName ? (
              <View style={styles.afterJobRow}>
                <Pressable style={styles.afterJobBtnFavorite} onPress={onFavoriteWorker}>
                  <Ionicons name="heart-outline" size={18} color={bookingTheme.colors.primary} />
                  <Text style={styles.afterJobBtnFavoriteText}>Lưu mẫu ảnh yêu thích</Text>
                </Pressable>
                <Pressable style={styles.afterJobBtnBlock} onPress={onBlockWorker}>
                  <Ionicons name="ban-outline" size={18} color="#B91C1C" />
                  <Text style={styles.afterJobBtnBlockText}>Chặn mẫu</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.composer}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Nhắn tin trao đổi với mẫu..."
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
              <Pressable style={styles.sendBtn} onPress={sendCustomerMessage}>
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
  summaryCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    ...bookingShadow,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  summaryDivider: {
    width: 1,
    alignSelf: "stretch",
    backgroundColor: bookingTheme.colors.border,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: "900",
    color: bookingTheme.colors.text,
  },
  summaryLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
  },
  postCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 14,
    ...bookingShadow,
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
  postSub: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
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
  },
  manageBtn: {
    marginTop: 12,
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1,
    borderColor: bookingTheme.colors.success,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  manageBtnText: {
    color: bookingTheme.colors.success,
    fontWeight: "800",
    fontSize: 13,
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
  bidRow: {
    marginTop: 12,
    paddingBottom: 6,
    gap: 10,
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
  bidWorker: {
    fontSize: 13,
    fontWeight: "800",
    color: bookingTheme.colors.text,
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
});

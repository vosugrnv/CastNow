import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMarketplace } from "../contexts/MarketplaceContext";
import { useUser } from "../contexts/UserContext";
import { castnowCustomer as C } from "../theme/customerTheme";

type Props = {
  onBack: () => void;
  onOpenRoom: (params: { jobId: string; workerId: string }) => void;
};

type ConversationItem = {
  jobId: string;
  workerId: string;
  workerName: string;
  serviceTitle: string;
  lastText: string;
  lastSenderRole: "customer" | "worker" | null;
  lastAt: number;
  unread: number;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelative(at: number): string {
  if (!at) return "";
  const diff = Date.now() - at;
  if (diff < 60_000) return "Vừa xong";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} phút`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} giờ`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} ngày`;
  const d = new Date(at);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function CustomerChatListScreen({ onBack, onOpenRoom }: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { jobs, bids, messages } = useMarketplace();

  const customerId = user?.authUid ?? "";

  const conversations = useMemo<ConversationItem[]>(() => {
    if (!customerId) return [];

    // Việc của khách hiện tại
    const myJobIds = new Set(
      jobs.filter((job) => job.customerId === customerId).map((job) => job.id),
    );
    if (myJobIds.size === 0) return [];

    // Map (jobId|workerId) -> conversation
    const map = new Map<string, ConversationItem>();

    // 1. Từ bids: mỗi bid của worker với job của tôi → 1 conversation tiềm năng
    for (const bid of bids) {
      if (!myJobIds.has(bid.jobId)) continue;
      const key = `${bid.jobId}|${bid.workerId}`;
      const job = jobs.find((j) => j.id === bid.jobId);
      if (!map.has(key)) {
        map.set(key, {
          jobId: bid.jobId,
          workerId: bid.workerId,
          workerName: bid.workerName || "Đối tác",
          serviceTitle: job?.serviceTitle ?? "Tin việc",
          lastText: bid.introMessage?.trim()
            ? `${bid.workerName}: ${bid.introMessage.trim()}`
            : "Đã chào giá cho công việc",
          lastSenderRole: "worker",
          lastAt: new Date(bid.createdAt).getTime() || 0,
          unread: 0,
        });
      }
    }

    // 2. Từ messages: cập nhật last message + unread (khách chưa đọc tin từ worker)
    for (const msg of messages) {
      if (!myJobIds.has(msg.jobId)) continue;
      const key = `${msg.jobId}|${msg.workerId}`;
      const job = jobs.find((j) => j.id === msg.jobId);
      const at = new Date(msg.createdAt).getTime() || 0;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          jobId: msg.jobId,
          workerId: msg.workerId,
          workerName:
            msg.senderRole === "worker"
              ? msg.senderName || "Đối tác"
              : bids.find((b) => b.jobId === msg.jobId && b.workerId === msg.workerId)?.workerName ?? "Đối tác",
          serviceTitle: job?.serviceTitle ?? "Tin việc",
          lastText: msg.text,
          lastSenderRole: msg.senderRole,
          lastAt: at,
          unread: msg.senderRole === "worker" ? 1 : 0,
        });
      } else {
        if (at >= existing.lastAt) {
          existing.lastText =
            msg.senderRole === "customer" ? `Bạn: ${msg.text}` : msg.text;
          existing.lastSenderRole = msg.senderRole;
          existing.lastAt = at;
        }
        // TODO(unread): khi có cờ read trong DB sẽ thay bằng count thật.
        if (msg.senderRole === "worker") existing.unread += 1;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.lastAt - a.lastAt);
  }, [bids, customerId, jobs, messages]);

  if (!customerId) {
    return (
      <View style={styles.safe}>
        <Header insetTop={insets.top} onBack={onBack} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Đăng nhập để xem tin nhắn</Text>
          <Text style={styles.emptySub}>
            Bạn cần đăng nhập để trò chuyện với đối tác CastNow.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <Header insetTop={insets.top} onBack={onBack} />

      {conversations.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="message-text-outline"
            size={48}
            color={C.chevron}
          />
          <Text style={styles.emptyTitle}>Chưa có cuộc trò chuyện nào</Text>
          <Text style={styles.emptySub}>
            Khi đối tác chào giá hoặc nhắn tin về tin việc của bạn, cuộc trò chuyện sẽ
            hiển thị tại đây.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 32 + Math.max(insets.bottom, 0) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {conversations.map((conv) => (
            <Pressable
              key={`${conv.jobId}|${conv.workerId}`}
              style={({ pressed }) => [
                styles.row,
                pressed && styles.rowPressed,
              ]}
              onPress={() =>
                onOpenRoom({ jobId: conv.jobId, workerId: conv.workerId })
              }
              accessibilityRole="button"
              accessibilityLabel={`Mở chat với ${conv.workerName}`}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(conv.workerName)}
                </Text>
              </View>
              <View style={styles.rowText}>
                <View style={styles.rowTopLine}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {conv.workerName}
                  </Text>
                  <Text style={styles.rowTime}>{formatRelative(conv.lastAt)}</Text>
                </View>
                <Text style={styles.rowService} numberOfLines={1}>
                  {conv.serviceTitle}
                </Text>
                <View style={styles.rowBottomLine}>
                  <Text
                    style={[
                      styles.rowLast,
                      conv.unread > 0 && styles.rowLastUnread,
                    ]}
                    numberOfLines={1}
                  >
                    {conv.lastText}
                  </Text>
                  {conv.unread > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {conv.unread > 9 ? "9+" : conv.unread}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function Header({
  insetTop,
  onBack,
}: {
  insetTop: number;
  onBack: () => void;
}) {
  return (
    <LinearGradient
      colors={[C.gradientStart, C.gradientMid, C.gradientEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop: insetTop + 16 }]}
    >
      <View style={styles.heroRow}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
        </Pressable>
        <View style={styles.heroTitleWrap}>
          <Text style={styles.heroTitle}>Tin nhắn</Text>
          <Text style={styles.heroSub}>Trò chuyện với đối tác CastNow</Text>
        </View>
        <View style={styles.heroPlaceholder} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },

  hero: {
    paddingHorizontal: 14,
    paddingBottom: 22,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  heroTitleWrap: { flex: 1, paddingHorizontal: 8 },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSub: {
    marginTop: 2,
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    fontWeight: "500",
  },
  heroPlaceholder: { width: 44, height: 44 },

  listContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 8,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: C.card,
  },
  rowPressed: { opacity: 0.7 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: C.primaryDeep,
    fontSize: 15,
    fontWeight: "800",
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTopLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowName: {
    flex: 1,
    color: C.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  rowTime: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  rowService: {
    marginTop: 2,
    color: C.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  rowBottomLine: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowLast: {
    flex: 1,
    color: C.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },
  rowLastUnread: { color: C.text, fontWeight: "700" },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },

  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySub: {
    color: C.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});

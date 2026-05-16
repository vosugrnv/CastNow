import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMarketplace } from "../contexts/MarketplaceContext";
import { useUser } from "../contexts/UserContext";
import { castnowCustomer as C } from "../theme/customerTheme";

type Props = {
  jobId: string;
  workerId: string;
  onBack: () => void;
};

const formatTime = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatVnd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return `${Math.round(value).toLocaleString("vi-VN")} đ`;
}

export default function CustomerChatRoomScreen({
  jobId,
  workerId,
  onBack,
}: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { jobs, bids, messages, sendMessage } = useMarketplace();

  const job = useMemo(() => jobs.find((item) => item.id === jobId), [jobs, jobId]);
  const bid = useMemo(
    () => bids.find((b) => b.jobId === jobId && b.workerId === workerId),
    [bids, jobId, workerId],
  );

  const conversationMessages = useMemo(
    () =>
      messages
        .filter((msg) => msg.jobId === jobId && msg.workerId === workerId)
        .slice()
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        ),
    [messages, jobId, workerId],
  );

  // Tên thợ: ưu tiên từ bid, fallback message worker, cuối cùng là "Đối tác"
  const workerName = useMemo(() => {
    if (bid?.workerName?.trim()) return bid.workerName.trim();
    const fromMsg = conversationMessages.find((m) => m.senderRole === "worker");
    if (fromMsg?.senderName?.trim()) return fromMsg.senderName.trim();
    return "Đối tác";
  }, [bid, conversationMessages]);

  const customerName = (user?.displayName ?? "").trim() || "Khách hàng";

  const [draft, setDraft] = useState("");
  const scrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    // Cuộn xuống cuối khi có tin nhắn mới
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(t);
  }, [conversationMessages.length]);

  const canSend = draft.trim().length > 0 && !!user?.authUid;

  const onSend = async () => {
    const text = draft.trim();
    if (!text || !user?.authUid) return;
    setDraft("");
    try {
      await sendMessage({
        jobId,
        workerId,
        senderRole: "customer",
        senderName: customerName,
        text,
      });
    } catch {
      // optimistic — đã thêm vào state local rồi
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 16 : 0}
    >
      <LinearGradient
        colors={[C.gradientStart, C.gradientMid, C.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 12 }]}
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

          <View style={styles.heroAvatar}>
            <Text style={styles.heroAvatarText}>{getInitials(workerName)}</Text>
          </View>

          <View style={styles.heroTextWrap}>
            <Text style={styles.heroName} numberOfLines={1}>
              {workerName}
            </Text>
            <Text style={styles.heroSub} numberOfLines={1}>
              {job?.serviceTitle ?? "Tin việc"}
            </Text>
          </View>

          <View style={styles.heroPlaceholder} />
        </View>

        {bid ? (
          <View style={styles.heroBidPill}>
            <Ionicons name="pricetag" size={12} color="#FFFFFF" />
            <Text style={styles.heroBidText}>
              Báo giá: {formatVnd(bid.quoteAmount)}
            </Text>
          </View>
        ) : null}
      </LinearGradient>

      <ScrollView
        ref={scrollRef}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {conversationMessages.length === 0 ? (
          <View style={styles.welcomeCard}>
            <Ionicons name="chatbubbles" size={28} color={C.primary} />
            <Text style={styles.welcomeTitle}>Bắt đầu trò chuyện</Text>
            <Text style={styles.welcomeSub}>
              Trao đổi cụ thể về yêu cầu công việc, thời gian, địa điểm với{" "}
              {workerName} trước khi chốt báo giá.
            </Text>
            {bid?.introMessage ? (
              <View style={styles.welcomeBidBox}>
                <Text style={styles.welcomeBidLabel}>Lời chào từ đối tác</Text>
                <Text style={styles.welcomeBidText}>{bid.introMessage}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          conversationMessages.map((msg) => {
            const mine = msg.senderRole === "customer";
            return (
              <View
                key={msg.id}
                style={[styles.msgRow, mine && styles.msgRowMine]}
              >
                <View style={[styles.bubble, mine && styles.bubbleMine]}>
                  <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                    {msg.text}
                  </Text>
                  <Text
                    style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}
                  >
                    {formatTime(msg.createdAt)}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View
        style={[
          styles.composer,
          { paddingBottom: Math.max(insets.bottom, 8) + 8 },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Nhập tin nhắn..."
          placeholderTextColor={C.textMuted}
          style={styles.composerInput}
          multiline
          maxLength={2000}
        />
        <Pressable
          style={[
            styles.sendBtn,
            !canSend && styles.sendBtnDisabled,
          ]}
          onPress={onSend}
          disabled={!canSend}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Gửi tin nhắn"
          accessibilityState={{ disabled: !canSend }}
        >
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },

  hero: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  heroAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAvatarText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  heroTextWrap: { flex: 1, minWidth: 0 },
  heroName: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  heroSub: {
    marginTop: 2,
    color: "rgba(255,255,255,0.88)",
    fontSize: 11,
    fontWeight: "600",
  },
  heroPlaceholder: { width: 40, height: 40 },
  heroBidPill: {
    alignSelf: "flex-start",
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  heroBidText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },

  messagesList: { flex: 1 },
  messagesContent: {
    padding: 14,
    gap: 8,
    flexGrow: 1,
  },

  welcomeCard: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 420,
    marginTop: 24,
    padding: 18,
    backgroundColor: C.card,
    borderRadius: 18,
    alignItems: "center",
    gap: 8,
  },
  welcomeTitle: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: "800",
    color: C.text,
    textAlign: "center",
  },
  welcomeSub: {
    fontSize: 13,
    color: C.textMuted,
    lineHeight: 19,
    textAlign: "center",
  },
  welcomeBidBox: {
    marginTop: 12,
    alignSelf: "stretch",
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(99,102,241,0.25)",
  },
  welcomeBidLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: C.primaryDeep,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  welcomeBidText: {
    fontSize: 13,
    color: C.text,
    lineHeight: 19,
  },

  msgRow: { alignItems: "flex-start" },
  msgRowMine: { alignItems: "flex-end" },
  bubble: {
    maxWidth: "82%",
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bubbleMine: { backgroundColor: C.primary },
  bubbleText: { color: C.text, fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: "#FFFFFF" },
  bubbleTime: {
    marginTop: 3,
    color: C.textMuted,
    fontSize: 10,
    fontWeight: "600",
  },
  bubbleTimeMine: { color: "rgba(255,255,255,0.85)" },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.sep,
    backgroundColor: C.card,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: C.canvas,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 11 : 8,
    paddingBottom: Platform.OS === "ios" ? 11 : 8,
    color: C.text,
    fontSize: 15,
    fontWeight: "500",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: C.primaryLight, opacity: 0.7 },
});

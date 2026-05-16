import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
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
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useUser } from "../../contexts/UserContext";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

const formatTime = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function formatRelativeShort(at: number): string {
  if (!at) return "";
  const diff = Date.now() - at;
  if (diff < 60_000) return "Vừa xong";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}p`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d`;
  const d = new Date(at);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function WorkerChatScreen() {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { user } = useUser();
  const { jobs, bids, messages, sendMessage } = useMarketplace();

  const workerId = user?.authUid ?? "";
  const workerName = user?.displayName?.trim() || "Partner CastNow";

  const conversationJobs = useMemo(() => {
    const jobIdsWithBid = new Set(
      bids.filter((bid) => bid.workerId === workerId).map((bid) => bid.jobId),
    );
    const list = jobs.filter(
      (job) => jobIdsWithBid.has(job.id) || job.assignedWorkerId === workerId,
    );
    // Sắp xếp: job có tin nhắn mới nhất lên đầu (giảm dần theo lastAt)
    return list
      .map((job) => {
        const msgs = messages.filter(
          (m) => m.jobId === job.id && m.workerId === workerId,
        );
        const lastAt = msgs.length
          ? new Date(msgs[msgs.length - 1].createdAt).getTime()
          : new Date(job.createdAt).getTime() || 0;
        return { job, lastAt };
      })
      .sort((a, b) => b.lastAt - a.lastAt)
      .map((item) => item.job);
  }, [bids, jobs, workerId, messages]);

  const [activeId, setActiveId] = useState<string>(conversationJobs[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const messagesScrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    if (!activeId && conversationJobs[0]?.id) {
      setActiveId(conversationJobs[0].id);
    }
  }, [activeId, conversationJobs]);

  const activeConversation = useMemo(
    () => conversationJobs.find((item) => item.id === activeId),
    [activeId, conversationJobs],
  );

  const activeMessages = useMemo(
    () =>
      messages
        .filter((msg) => msg.jobId === activeId && msg.workerId === workerId)
        .slice()
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        ),
    [messages, activeId, workerId],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      messagesScrollRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(t);
  }, [activeMessages.length, activeId]);

  const lastMessageForJob = (jobId: string) => {
    const msgs = messages.filter((m) => m.jobId === jobId && m.workerId === workerId);
    return msgs[msgs.length - 1];
  };

  const unreadForJob = (jobId: string) =>
    messages.filter(
      (msg) =>
        msg.jobId === jobId && msg.workerId === workerId && msg.senderRole === "customer",
    ).length;

  const send = async () => {
    const text = draft.trim();
    if (!text || !activeId) return;
    await sendMessage({
      jobId: activeId,
      workerId,
      senderRole: "worker",
      senderName: workerName,
      text,
    });
    setDraft("");
  };

  const tabBarReserve = Math.max(insets.bottom, 8) + 88;
  const convListMaxH = Math.min(240, Math.round(winH * 0.34));

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 52 : 0}
    >
      <LinearGradient
        colors={[C.primaryDeep, C.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <Text style={styles.heroTitle}>Tin nhắn</Text>
        <Text style={styles.heroSub}>Trao đổi trực tiếp với khách hàng của bạn</Text>
      </LinearGradient>

      {conversationJobs.length === 0 ? (
        <View style={[styles.emptyFull, { paddingBottom: tabBarReserve }]}>
          <View style={[styles.emptyCard, workerShadowSoft]}>
            <MaterialCommunityIcons
              name="message-text-outline"
              size={40}
              color={C.textSubtle}
            />
            <Text style={styles.emptyTitle}>Chưa có hội thoại nào</Text>
            <Text style={styles.emptySub}>
              Chào giá các đơn mới để bắt đầu trò chuyện với khách.
            </Text>
          </View>
        </View>
      ) : (
        <View style={[styles.body, { paddingBottom: tabBarReserve }]}>
          <View style={[styles.convListOuter, { maxHeight: convListMaxH }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.convListContent}
            >
              {conversationJobs.map((job) => {
                const isActive = job.id === activeId;
                const unread = unreadForJob(job.id);
                const lastMsg = lastMessageForJob(job.id);
                const lastAt = lastMsg
                  ? new Date(lastMsg.createdAt).getTime()
                  : 0;
                return (
                  <Pressable
                    key={job.id}
                    style={[styles.convItem, isActive && styles.convItemActive]}
                    onPress={() => setActiveId(job.id)}
                  >
                    <View style={styles.avatarWrap}>
                      <Text style={styles.avatarText}>{getInitials(job.customerName)}</Text>
                    </View>
                    <View style={styles.convItemText}>
                      <View style={styles.convTopLine}>
                        <Text
                          style={[styles.convName, isActive && styles.convNameActive]}
                          numberOfLines={1}
                        >
                          {job.customerName}
                        </Text>
                        {lastAt > 0 ? (
                          <Text style={styles.convTime}>
                            {formatRelativeShort(lastAt)}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={styles.convLast} numberOfLines={1}>
                        {lastMsg
                          ? `${lastMsg.senderRole === "worker" ? "Bạn: " : ""}${lastMsg.text}`
                          : job.serviceTitle}
                      </Text>
                    </View>
                    {unread > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{unread}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.chatPane}>
            <View style={styles.chatHeader}>
              <View style={styles.chatHeaderAvatar}>
                <Text style={styles.chatHeaderAvatarText}>
                  {getInitials(activeConversation?.customerName ?? "?")}
                </Text>
              </View>
              <View style={styles.chatHeaderText}>
                <Text style={styles.chatHeaderName} numberOfLines={1}>
                  {activeConversation?.customerName ?? "Khách hàng"}
                </Text>
                <Text style={styles.chatHeaderMeta} numberOfLines={1}>
                  {activeConversation?.serviceTitle ?? "Tin việc"}
                </Text>
              </View>
            </View>

            <ScrollView
              ref={messagesScrollRef}
              style={styles.messagesList}
              contentContainerStyle={styles.messagesContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {activeMessages.length === 0 ? (
                <Text style={styles.noMsgText}>
                  Hãy gửi lời chào đầu tiên đến khách của bạn.
                </Text>
              ) : (
                activeMessages.map((msg) => {
                  const mine = msg.senderRole === "worker";
                  return (
                    <View
                      key={msg.id}
                      style={[styles.msgRow, mine && styles.msgRowMine]}
                    >
                      <View style={[styles.bubble, mine && styles.bubbleMine]}>
                        <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                          {msg.text}
                        </Text>
                        <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
                          {formatTime(msg.createdAt)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>

            <View style={styles.composer}>
              <Pressable style={styles.composerAdd} hitSlop={8}>
                <Ionicons name="add" size={20} color={C.primary} />
              </Pressable>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Nhập tin nhắn..."
                placeholderTextColor={C.textSubtle}
                style={styles.composerInput}
                multiline
                maxLength={2000}
              />
              <Pressable
                style={[styles.composerSend, !draft.trim() && styles.composerSendDisabled]}
                onPress={send}
                disabled={!draft.trim()}
                hitSlop={8}
              >
                <Ionicons name="send" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  hero: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  heroSub: {
    marginTop: 4,
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    fontWeight: "500",
  },

  body: {
    flex: 1,
    flexDirection: "column",
    minHeight: 0,
    paddingTop: 14,
    paddingHorizontal: 16,
  },

  emptyFull: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 20,
    paddingTop: 24,
    justifyContent: "flex-start",
    alignItems: "stretch",
  },

  convListOuter: {
    flexShrink: 0,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    overflow: "hidden",
    marginBottom: 12,
    ...workerShadowSoft,
  },
  convListContent: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    gap: 4,
    flexGrow: 1,
  },

  emptyCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 10,
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
  },
  emptyTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySub: {
    color: C.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },

  convItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surfaceAlt,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginHorizontal: 6,
    marginVertical: 4,
    gap: 12,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  convItemActive: {
    borderColor: C.primary,
    backgroundColor: C.primaryFaint,
  },
  convItemText: { flex: 1, minWidth: 0 },
  convTopLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  convTime: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: C.primaryDeep,
    fontSize: 14,
    fontWeight: "800",
  },
  convName: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "left",
  },
  convNameActive: { color: C.primary },
  convLast: {
    marginTop: 3,
    color: C.textMuted,
    fontSize: 12,
    textAlign: "left",
    fontWeight: "500",
  },
  unreadBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 999,
    backgroundColor: C.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },

  chatPane: {
    flex: 1,
    minHeight: 0,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    overflow: "hidden",
    ...workerShadowSoft,
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  chatHeaderAvatarText: { color: C.primaryDeep, fontSize: 12, fontWeight: "800" },
  chatHeaderText: { flex: 1, minWidth: 0 },
  chatHeaderName: { color: C.text, fontSize: 15, fontWeight: "800" },
  chatHeaderMeta: { color: C.textMuted, fontSize: 10, marginTop: 2, fontWeight: "600" },

  messagesList: { flex: 1 },
  messagesContent: { padding: 14, gap: 8, flexGrow: 1, paddingBottom: 20 },
  noMsgText: {
    textAlign: "center",
    color: C.textSubtle,
    fontSize: 14,
    fontStyle: "italic",
    paddingVertical: 32,
    paddingHorizontal: 16,
    lineHeight: 20,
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
  bubbleTime: { marginTop: 2, color: C.textMuted, fontSize: 9, fontWeight: "600" },
  bubbleTimeMine: { color: "rgba(255,255,255,0.8)" },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    paddingBottom: Platform.OS === "ios" ? 10 : 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    backgroundColor: C.surface,
  },
  composerAdd: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 10 : 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 8,
    color: C.text,
    fontSize: 15,
    fontWeight: "500",
  },
  composerSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerSendDisabled: { backgroundColor: C.primarySoft },
});

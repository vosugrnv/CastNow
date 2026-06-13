import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { startTransition, useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCustomerChatRead } from "../contexts/CustomerChatReadContext";
import { useLocale } from "../contexts/LocaleContext";
import {
  canonicalJobIdForCustomerWorker,
  jobBelongsToCustomer,
  messagesForCustomerWorkerThread,
} from "../lib/marketplacePairChat";
import { useMarketplace } from "../contexts/MarketplaceContext";
import { useUser } from "../contexts/UserContext";
import {
  workerColors as W,
  workerRadius,
  workerShadowSoft,
} from "../theme/workerTheme";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../components/ImeSafeTextInput";

type Props = {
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

/** Phòng chat khách–đối tác, giao diện cùng khối với `WorkerChatRoomContent` (teal + khung chat). */
export default function CustomerChatRoomScreen({ workerId, onBack }: Props) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { markThreadReadThrough } = useCustomerChatRead();
  const { jobs, bids, messages, sendMessage, refreshMarketplaceRemote } = useMarketplace();
  const pullAtRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - pullAtRef.current >= 2000) {
        pullAtRef.current = now;
        void refreshMarketplaceRemote();
      }
    }, [refreshMarketplaceRemote]),
  );

  const customerId = user?.authUid?.trim() ?? "";
  const customerDisplayName = user?.displayName?.trim();
  const customerPhone = user?.phoneNumber?.trim();

  const myJobIds = useMemo(
    () =>
      new Set(
        jobs
          .filter((j) => jobBelongsToCustomer(j, customerId, customerDisplayName, customerPhone))
          .map((j) => j.id),
      ),
    [jobs, customerId, customerDisplayName, customerPhone],
  );

  const workerBids = useMemo(
    () =>
      bids
        .filter((b) => b.workerId === workerId && myJobIds.has(b.jobId))
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [bids, workerId, myJobIds],
  );

  const bid = workerBids[0];

  const canonicalJobId = useMemo(
    () =>
      customerId
        ? canonicalJobIdForCustomerWorker(
            jobs,
            bids,
            customerId,
            customerDisplayName,
            workerId,
            customerPhone,
          )
        : null,
    [jobs, bids, customerId, customerDisplayName, customerPhone, workerId],
  );

  const conversationMessages = useMemo(
    () =>
      customerId
        ? messagesForCustomerWorkerThread(
            messages,
            jobs,
            bids,
            customerId,
            customerDisplayName,
            workerId,
            customerPhone,
          )
        : [],
    [messages, jobs, bids, customerId, customerDisplayName, customerPhone, workerId],
  );

  useEffect(() => {
    if (!customerId) return;
    const readThroughIso =
      conversationMessages.length > 0
        ? new Date(
            Math.max(
              ...conversationMessages.map((m) => new Date(m.createdAt).getTime()),
            ),
          ).toISOString()
        : new Date().toISOString();
    markThreadReadThrough(customerId, workerId, readThroughIso);
  }, [customerId, workerId, conversationMessages, markThreadReadThrough]);

  const workerName = useMemo(() => {
    if (bid?.workerName?.trim()) return bid.workerName.trim();
    const fromMsg = conversationMessages.find((m) => m.senderRole === "worker");
    if (fromMsg?.senderName?.trim()) return fromMsg.senderName.trim();
    return t("chat.partnerFallback");
  }, [bid, conversationMessages, t]);

  const customerName = (user?.displayName ?? "").trim() || t("activity.customerFallback");

  const draftRef = useRef<ImeSafeTextInputHandle>(null);
  const draftLiveRef = useRef("");
  const [draftUiGen, bumpDraftUi] = useReducer((x: number) => x + 1, 0);
  const scrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(timer);
  }, [conversationMessages.length]);

  const canSend = useMemo(
    () => draftLiveRef.current.trim().length > 0 && !!user?.authUid && !!canonicalJobId,
    [draftUiGen, user?.authUid, canonicalJobId],
  );

  const onSend = async () => {
    const text = draftLiveRef.current.trim();
    if (!text || !user?.authUid || !canonicalJobId) return;
    draftLiveRef.current = "";
    draftRef.current?.setNativeValue("");
    startTransition(() => bumpDraftUi());
    try {
      await sendMessage({
        jobId: canonicalJobId,
        workerId,
        senderRole: "customer",
        senderName: customerName,
        text,
      });
    } catch {
      // optimistic
    }
  };

  const tabBarReserve = Math.max(insets.bottom, 8) + 88;

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 52 : 0}
    >
      <LinearGradient
        colors={[W.primaryDeep, W.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <View style={styles.heroTopRow}>
          <Pressable
            style={styles.heroBackBtn}
            onPress={onBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("worker.chat.backA11y")}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.heroTitle}>{t("worker.chat.title")}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={[styles.body, { paddingBottom: tabBarReserve }]}>
        <View style={[styles.chatPane, workerShadowSoft]}>
          <View style={styles.chatHeader}>
            <View style={styles.chatHeaderAvatar}>
              <Text style={styles.chatHeaderAvatarText}>{getInitials(workerName)}</Text>
            </View>
            <View style={styles.chatHeaderText}>
              <Text style={styles.chatHeaderName} numberOfLines={1}>
                {workerName}
              </Text>
            </View>
          </View>

          {bid ? (
            <View style={styles.quoteRow}>
              <Ionicons name="pricetag" size={14} color={W.primary} />
              <Text style={styles.quoteText}>
                {t("chat.room.quote", { amount: formatVnd(bid.quoteAmount) })}
              </Text>
            </View>
          ) : null}

          <ScrollView
            ref={scrollRef}
            style={styles.messagesList}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {conversationMessages.length === 0 ? (
              <View style={styles.welcomeMinimal}>
                {bid?.introMessage?.trim() ? (
                  <Text style={styles.welcomeIntro}>{bid.introMessage.trim()}</Text>
                ) : (
                  <Text style={styles.welcomeShort}>{t("chat.room.emptyPrompt")}</Text>
                )}
              </View>
            ) : (
              conversationMessages.map((msg) => {
                const mine = msg.senderRole === "customer";
                return (
                  <View key={msg.id} style={[styles.msgRow, mine && styles.msgRowMine]}>
                    <View style={[styles.bubble, mine && styles.bubbleMine]}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{msg.text}</Text>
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
              <Ionicons name="add" size={20} color={W.primary} />
            </Pressable>
            <ImeSafeTextInput
              ref={draftRef}
              remountToken={workerId}
              initialValue=""
              onTyping={(text) => {
                draftLiveRef.current = text;
                startTransition(() => bumpDraftUi());
              }}
              placeholder={t("chat.room.inputPlaceholder")}
              placeholderTextColor={W.textSubtle}
              style={styles.composerInput}
              multiline
              maxLength={2000}
            />
            <Pressable
              style={[styles.composerSend, !canSend && styles.composerSendDisabled]}
              onPress={onSend}
              disabled={!canSend}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("chat.room.a11ySend")}
              accessibilityState={{ disabled: !canSend }}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: W.bg },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  heroBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  body: {
    flex: 1,
    minHeight: 0,
    paddingTop: 14,
    paddingHorizontal: 16,
  },
  chatPane: {
    flex: 1,
    minHeight: 0,
    backgroundColor: W.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: W.border,
    overflow: "hidden",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: W.divider,
  },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: W.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  chatHeaderAvatarText: { color: W.primaryDeep, fontSize: 12, fontWeight: "800" },
  chatHeaderText: { flex: 1, minWidth: 0 },
  chatHeaderName: { color: W.text, fontSize: 15, fontWeight: "800" },
  quoteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: W.divider,
    backgroundColor: W.surfaceAlt,
  },
  quoteText: { color: W.text, fontSize: 12, fontWeight: "700", flex: 1 },
  messagesList: { flex: 1 },
  messagesContent: { padding: 14, gap: 8, flexGrow: 1, paddingBottom: 20 },
  welcomeMinimal: {
    alignSelf: "stretch",
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: W.surfaceAlt,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: W.border,
  },
  welcomeShort: {
    fontSize: 13,
    color: W.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  welcomeIntro: {
    fontSize: 14,
    color: W.text,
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
  bubbleMine: { backgroundColor: W.primary },
  bubbleText: { color: W.text, fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: "#FFFFFF" },
  bubbleTime: { marginTop: 2, color: W.textMuted, fontSize: 9, fontWeight: "600" },
  bubbleTimeMine: { color: "rgba(255,255,255,0.8)" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: W.divider,
    backgroundColor: W.surface,
  },
  composerAdd: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: W.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: W.surfaceAlt,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 10 : 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 8,
    color: W.text,
    fontSize: 15,
    fontWeight: "500",
  },
  composerSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: W.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerSendDisabled: { backgroundColor: W.primarySoft },
});

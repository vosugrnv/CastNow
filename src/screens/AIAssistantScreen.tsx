import React, { startTransition, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../components/ImeSafeTextInput";

/** Chừa chỗ cho bottom tab (nút AI tròn + thanh tab). */
const BOTTOM_TAB_CLEARANCE = 96;

type AIAssistantScreenProps = {
  onOpenBooking: () => void;
};

type ChatRole = "assistant" | "user";

type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
};

function buildSeedMessages(tr: (key: string) => string): ChatMessage[] {
  return [
    { id: "seed-a1", role: "assistant", text: tr("assistant.demoGreeting") },
    { id: "seed-u1", role: "user", text: tr("assistant.demoUser") },
    { id: "seed-a2", role: "assistant", text: tr("assistant.demoReply") },
  ];
}

function isOnlySeedThread(messages: ChatMessage[]): boolean {
  return messages.length === 0 || messages.every((m) => m.id.startsWith("seed-"));
}

export default function AIAssistantScreen({ onOpenBooking }: AIAssistantScreenProps) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const prompts = React.useMemo(
    () => [t("assistant.prompt1"), t("assistant.prompt2"), t("assistant.prompt3")],
    [t],
  );

  const chipReplyKeys = React.useMemo(
    () => ["assistant.chipReply1", "assistant.chipReply2", "assistant.chipReply3"] as const,
    [],
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => buildSeedMessages(t));

  useEffect(() => {
    setMessages((prev) => (isOnlySeedThread(prev) ? buildSeedMessages(t) : prev));
  }, [t]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages, scrollToEnd]);

  const appendExchange = useCallback((userText: string, assistantText: string) => {
    const base = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `u-${base}`, role: "user", text: userText },
      { id: `a-${base}`, role: "assistant", text: assistantText },
    ]);
  }, []);

  const handleSuggestedPrompt = useCallback(
    (index: number) => {
      const text = prompts[index];
      if (!text?.trim()) return;
      const key = chipReplyKeys[index];
      appendExchange(text.trim(), t(key));
    },
    [appendExchange, chipReplyKeys, prompts, t],
  );

  const draftRef = useRef<ImeSafeTextInputHandle>(null);
  const draftLiveRef = useRef("");
  const [draftUiGen, bumpDraftUi] = useReducer((x: number) => x + 1, 0);
  const canSend = useMemo(() => draftLiveRef.current.trim().length > 0, [draftUiGen]);

  const handleSend = useCallback(() => {
    const text = draftLiveRef.current.trim();
    if (!text) return;
    draftLiveRef.current = "";
    draftRef.current?.setNativeValue("");
    startTransition(() => bumpDraftUi());
    appendExchange(text, t("assistant.followUp"));
  }, [appendExchange, t]);

  const bottomPad = Math.max(insets.bottom, 10) + BOTTOM_TAB_CLEARANCE;

  return (
    <SafeAreaView style={styles.flex} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 4 : 0}
      >
        <View style={styles.flex}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerAvatar}>
              <MaterialCommunityIcons name="robot-excited-outline" size={22} color="#0F1E4D" />
            </View>
            <View>
              <Text style={styles.headerTitle}>{t("assistant.title")}</Text>
              <Text style={styles.headerSubtitle}>{t("assistant.subtitle")}</Text>
            </View>
          </View>
          <Pressable style={styles.headerAction}>
            <Ionicons name="ellipsis-horizontal" size={18} color="#64748B" />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollToEnd}
        >
          <View style={styles.contextCard}>
            <View style={styles.contextBadge}>
              <Ionicons name="sparkles" size={14} color="#6366F1" />
              <Text style={styles.contextBadgeText}>{t("assistant.contextBadge")}</Text>
            </View>
            <Text style={styles.contextTitle}>{t("assistant.contextTitle")}</Text>
            <Text style={styles.contextText}>{t("assistant.contextBody")}</Text>
          </View>

          {messages.map((item) => (
            <View
              key={item.id}
              style={[
                styles.messageRow,
                item.role === "user" ? styles.messageRowUser : styles.messageRowAssistant,
              ]}
            >
              {item.role === "assistant" ? (
                <View style={styles.messageAvatar}>
                  <MaterialCommunityIcons name="robot-outline" size={18} color="#0F1E4D" />
                </View>
              ) : null}

              <View
                style={[
                  styles.messageBubble,
                  item.role === "user" ? styles.userBubble : styles.assistantBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    item.role === "user" ? styles.userMessageText : styles.assistantMessageText,
                  ]}
                >
                  {item.text}
                </Text>
              </View>
            </View>
          ))}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("assistant.suggestedQuestions")}</Text>
            <View style={styles.promptWrap}>
              {prompts.map((prompt, index) => (
                <Pressable
                  key={chipReplyKeys[index]}
                  style={({ pressed }) => [styles.promptChip, pressed && styles.promptChipPressed]}
                  onPress={() => handleSuggestedPrompt(index)}
                >
                  <Text style={styles.promptChipText}>{prompt}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.bookingCard}>
            <View style={styles.bookingCardTop}>
              <View style={styles.bookingIconWrap}>
                <MaterialCommunityIcons name="camera-account" size={22} color="#6366F1" />
              </View>
              <View style={styles.bookingTextWrap}>
                <Text style={styles.bookingTitle}>{t("assistant.openBookingTitle")}</Text>
                <Text style={styles.bookingText}>{t("assistant.openBookingBody")}</Text>
              </View>
            </View>

            <Pressable style={styles.primaryButton} onPress={onOpenBooking}>
              <Text style={styles.primaryButtonText}>{t("assistant.openBookingBtn")}</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </ScrollView>

        <View style={[styles.composerWrap, { paddingBottom: bottomPad }]}>
          <View style={styles.composer}>
            <Ionicons name="add-circle-outline" size={22} color="#94A3B8" />
            <ImeSafeTextInput
              ref={draftRef}
              initialValue=""
              onTyping={(text) => {
                draftLiveRef.current = text;
                startTransition(() => bumpDraftUi());
              }}
              placeholder={t("assistant.inputPlaceholder")}
              placeholderTextColor="#94A3B8"
              style={styles.composerInput}
              multiline
              maxLength={2000}
              returnKeyType="default"
              blurOnSubmit={false}
            />
            <Pressable
              style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
              onPress={handleSend}
              disabled={!canSend}
            >
              <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: "#F6F7FB",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F6F7FB",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8EEFF",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  headerSubtitle: {
    marginTop: 3,
    fontSize: 13,
    color: "#64748B",
    fontWeight: "600",
  },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 16,
  },
  contextCard: {
    backgroundColor: "#0F1E4D",
    borderRadius: 24,
    padding: 18,
  },
  contextBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  contextBadgeText: {
    color: "#E2E8F0",
    fontSize: 11,
    fontWeight: "800",
  },
  contextTitle: {
    marginTop: 14,
    color: "#FFFFFF",
    fontSize: 24,
    lineHeight: 31,
    fontWeight: "800",
  },
  contextText: {
    marginTop: 10,
    color: "#CBD5E1",
    fontSize: 15,
    lineHeight: 22,
  },
  messageRow: {
    marginTop: 14,
    flexDirection: "row",
  },
  messageRowAssistant: {
    justifyContent: "flex-start",
  },
  messageRowUser: {
    justifyContent: "flex-end",
  },
  messageAvatar: {
    width: 36,
    height: 36,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8EEFF",
    marginRight: 10,
    marginTop: 4,
  },
  messageBubble: {
    maxWidth: "80%",
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  assistantBubble: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    borderTopLeftRadius: 8,
  },
  userBubble: {
    backgroundColor: "#1D4ED8",
    borderBottomRightRadius: 8,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  assistantMessageText: {
    color: "#1F2937",
    fontWeight: "600",
  },
  userMessageText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  section: {
    marginTop: 22,
  },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 18,
    fontWeight: "800",
    color: "#1F2937",
  },
  promptWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  promptChip: {
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  promptChipPressed: {
    backgroundColor: "#EEF2FF",
    borderColor: "#C7D2FE",
  },
  promptChipText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "700",
  },
  bookingCard: {
    marginTop: 22,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    padding: 16,
  },
  bookingCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  bookingIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF2FF",
  },
  bookingTextWrap: {
    flex: 1,
  },
  bookingTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: "#1F2937",
  },
  bookingText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 21,
    color: "#64748B",
  },
  primaryButton: {
    marginTop: 16,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: "#6366F1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: "#F6F7FB",
    borderTopWidth: 1,
    borderTopColor: "#E8EDF5",
  },
  composer: {
    minHeight: 52,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  composerInput: {
    flex: 1,
    color: "#1F2937",
    fontSize: 15,
    lineHeight: 22,
    maxHeight: 104,
    paddingVertical: 6,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F1E4D",
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
});

import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

type AIAssistantScreenProps = {
  onOpenBooking: () => void;
};

const prompts = [
  "Gợi ý dịch vụ phù hợp với nhu cầu của tôi",
  "Tư vấn chi phí ước tính trước khi đặt",
  "Nên chọn thợ nào cho việc gấp hôm nay?",
];

const conversation = [
  {
    id: "1",
    role: "assistant" as const,
    text: "Chào bạn, mình là Trợ lý AI của CastNow. Bạn muốn đăng tin tuyển mẫu hay tìm ekip chụp ảnh hôm nay?",
  },
  {
    id: "2",
    role: "user" as const,
    text: "Tôi cần thợ sửa điều hòa đến gấp tối nay.",
  },
  {
    id: "3",
    role: "assistant" as const,
    text: "Mình gợi ý nhóm 'Điện lạnh' và ưu tiên thợ gần bạn, đến nhanh. Bạn có muốn mình mở luôn flow đặt lịch để chọn thời gian không?",
  },
];

export default function AIAssistantScreen({ onOpenBooking }: AIAssistantScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerAvatar}>
            <MaterialCommunityIcons name="robot-excited-outline" size={22} color="#0F1E4D" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Trợ lý AI</Text>
            <Text style={styles.headerSubtitle}>Đang sẵn sàng tư vấn cho bạn</Text>
          </View>
        </View>
        <Pressable style={styles.headerAction}>
          <Ionicons name="ellipsis-horizontal" size={18} color="#64748B" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.contextCard}>
          <View style={styles.contextBadge}>
            <Ionicons name="sparkles" size={14} color="#6366F1" />
            <Text style={styles.contextBadgeText}>Ngôn ngữ gợi ý</Text>
          </View>
          <Text style={styles.contextTitle}>Mô tả vấn đề của bạn như đang nhắn tin</Text>
          <Text style={styles.contextText}>
            AI sẽ hỏi tiếp để làm rõ nhu cầu, sau đó đưa bạn vào flow đặt lịch phù hợp.
          </Text>
        </View>

        {conversation.map((item) => (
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
          <Text style={styles.sectionTitle}>Câu hỏi gợi ý</Text>
          <View style={styles.promptWrap}>
            {prompts.map((prompt) => (
              <Pressable key={prompt} style={styles.promptChip}>
                <Text style={styles.promptChipText}>{prompt}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.bookingCard}>
          <View style={styles.bookingCardTop}>
            <View style={styles.bookingIconWrap}>
              <Ionicons name="calendar-outline" size={20} color="#16A34A" />
            </View>
            <View style={styles.bookingTextWrap}>
              <Text style={styles.bookingTitle}>Mở flow đặt lịch</Text>
              <Text style={styles.bookingText}>
                Khi đã đủ thông tin, bạn có thể nhảy sang booking flow để chọn lịch và thợ.
              </Text>
            </View>
          </View>

          <Pressable style={styles.primaryButton} onPress={onOpenBooking}>
            <Text style={styles.primaryButtonText}>Mở flow đặt lịch</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </ScrollView>

      <View style={styles.composerWrap}>
        <View style={styles.composer}>
          <Ionicons name="add-circle-outline" size={22} color="#94A3B8" />
          <TextInput
            value=""
            editable={false}
            placeholder="Mô tả nhu cầu của bạn..."
            placeholderTextColor="#94A3B8"
            style={styles.composerInput}
          />
          <Pressable style={styles.sendButton}>
            <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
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
    paddingBottom: 150,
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
    backgroundColor: "#ECFDF3",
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
    backgroundColor: "#16A34A",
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
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 18,
  },
  composer: {
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    paddingLeft: 14,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  composerInput: {
    flex: 1,
    color: "#1F2937",
    fontSize: 15,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F1E4D",
  },
});

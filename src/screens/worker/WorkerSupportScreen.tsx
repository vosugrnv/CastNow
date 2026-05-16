import React, { useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Channel = {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  soft: string;
  action: () => void;
};

type Faq = { id: string; q: string; a: string };

const faqs: Faq[] = [
  {
    id: "f1",
    q: "Sao tôi không nhận được việc mới?",
    a: "Hãy đảm bảo trạng thái Online đang bật, đã chọn đúng khu vực làm việc, và hồ sơ Partner đã được duyệt. Tỷ lệ huỷ cao hoặc đánh giá thấp có thể khiến hệ thống ưu tiên thợ khác.",
  },
  {
    id: "f2",
    q: "Cách báo giá để khách dễ chốt?",
    a: "Báo giá rõ ràng theo khối lượng việc, thêm lời nhắn ngắn về phương án và thời gian có mặt. Tham khảo giá thị trường hiển thị trong màn chào giá.",
  },
  {
    id: "f3",
    q: "Tiền chốt đơn được tất toán khi nào?",
    a: "Tiền sẽ chuyển vào ví Partner ngay khi khách bấm xác nhận hoàn thành. Phần còn chờ tất toán hiển thị ở trang Ví.",
  },
  {
    id: "f4",
    q: "Khách không xác nhận hoàn thành thì sao?",
    a: "Sau 24 giờ kể từ thời điểm bạn báo hoàn thành, hệ thống sẽ tự động tất toán nếu không có khiếu nại. Bạn có thể chủ động liên hệ CSKH để hỗ trợ.",
  },
  {
    id: "f5",
    q: "Làm sao rút tiền nhanh nhất?",
    a: "Vào trang Ví → Rút tiền, chọn ngân hàng đã liên kết. Lệnh rút thực hiện trong 1-2 giờ làm việc.",
  },
];

export default function WorkerSupportScreen() {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [issue, setIssue] = useState("");

  const channels: Channel[] = [
    {
      id: "hotline",
      label: "Hotline 24/7",
      description: "1900 9999",
      icon: "phone-in-talk-outline",
      tint: "#0D9488",
      soft: "#CCFBF1",
      action: () => {
        Linking.openURL("tel:19009999").catch(() => {});
      },
    },
    {
      id: "zalo",
      label: "Zalo Partner",
      description: "Nhắn tin với CSKH",
      icon: "chat-processing-outline",
      tint: "#0EA5E9",
      soft: "#E0F2FE",
      action: () => {
        Linking.openURL("https://zalo.me/castnow").catch(() => {});
      },
    },
    {
      id: "email",
      label: "Email hỗ trợ",
      description: "partner@castnow.vn",
      icon: "email-outline",
      tint: "#7C3AED",
      soft: "#FEF3C7",
      action: () => {
        Linking.openURL("mailto:partner@castnow.vn").catch(() => {});
      },
    },
    {
      id: "ticket",
      label: "Tạo phiếu hỗ trợ",
      description: "CSKH phản hồi trong 2 giờ",
      icon: "ticket-confirmation-outline",
      tint: "#6366F1",
      soft: "#E0E7FF",
      action: () => {
        Alert.alert("Phiếu hỗ trợ", "Vui lòng mô tả vấn đề ở phần bên dưới và bấm Gửi.");
      },
    },
  ];

  const submit = () => {
    if (issue.trim().length < 10) {
      Alert.alert("Hỗ trợ", "Vui lòng mô tả chi tiết vấn đề (tối thiểu 10 ký tự).");
      return;
    }
    Alert.alert("Đã gửi", "CastNow đã nhận yêu cầu, CSKH sẽ liên hệ trong 1-2 giờ.");
    setIssue("");
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Hỗ trợ Partner"
        subtitle="Liên hệ CSKH 24/7 hoặc tạo phiếu yêu cầu hỗ trợ."
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Liên hệ ngay</Text>
        <View style={styles.channelGrid}>
          {channels.map((ch) => (
            <Pressable
              key={ch.id}
              style={[styles.channelCard, workerShadowSoft]}
              onPress={ch.action}
            >
              <View style={[styles.channelIcon, { backgroundColor: ch.soft }]}>
                <MaterialCommunityIcons name={ch.icon} size={22} color={ch.tint} />
              </View>
              <Text style={styles.channelLabel}>{ch.label}</Text>
              <Text style={styles.channelSub} numberOfLines={2}>
                {ch.description}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Câu hỏi thường gặp</Text>
        <View style={[styles.faqList, workerShadowSoft]}>
          {faqs.map((f, idx) => {
            const isExpanded = expanded === f.id;
            return (
              <Pressable
                key={f.id}
                style={[
                  styles.faqItem,
                  idx < faqs.length - 1 && styles.faqDivider,
                ]}
                onPress={() => setExpanded(isExpanded ? null : f.id)}
              >
                <View style={styles.faqRow}>
                  <Text style={styles.faqQ}>{f.q}</Text>
                  <Ionicons
                    name={isExpanded ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={C.textMuted}
                  />
                </View>
                {isExpanded ? <Text style={styles.faqA}>{f.a}</Text> : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Gửi vấn đề bạn đang gặp</Text>
        <View style={[styles.formCard, workerShadowSoft]}>
          <TextInput
            value={issue}
            onChangeText={setIssue}
            placeholder="Mô tả tình huống, mã đơn liên quan, ảnh chụp… "
            placeholderTextColor={C.textSubtle}
            multiline
            style={styles.input}
          />
          <Pressable style={styles.submit} onPress={submit}>
            <Ionicons name="send" size={15} color="#FFFFFF" />
            <Text style={styles.submitText}>Gửi yêu cầu</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  sectionTitle: {
    marginTop: 6,
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  channelGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  channelCard: {
    width: "48%",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 6,
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  channelLabel: { color: C.text, fontSize: 13, fontWeight: "800" },
  channelSub: { color: C.textMuted, fontSize: 11, fontWeight: "600" },

  faqList: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  faqItem: { paddingHorizontal: 14, paddingVertical: 12 },
  faqDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  faqQ: { color: C.text, fontSize: 13, fontWeight: "800", flex: 1 },
  faqA: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 18,
    marginTop: 6,
  },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 10,
  },
  input: {
    minHeight: 100,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.text,
    fontSize: 13,
    fontWeight: "500",
    textAlignVertical: "top",
  },
  submit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.primary,
  },
  submitText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});

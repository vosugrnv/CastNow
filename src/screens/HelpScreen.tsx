import { Feather, Ionicons } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import type { AccountStackParamList } from "../navigation/accountStackTypes";

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const tabNav = navigation.getParent();

  const handleBack = () => {
    navigation.goBack();
  };

  const handleOpenKai = () => {
    tabNav?.navigate("Assistant");
  };

  const handleOpenBenefits = () => {
    Alert.alert("Lợi ích CastNow", "Nội dung sẽ được cập nhật sau.");
  };

  const handleOpenFaq = () => {
    Alert.alert("Câu hỏi thường gặp", "Nội dung sẽ được cập nhật sau.");
  };

  const handleSendEmail = () => {
    void Linking.openURL("mailto:support@castnow.vn").catch(() => {});
  };

  /** Đệm cuối: tab bar hệ thống + safe area — không chồng nội dung */
  const scrollBottomPad = tabBarHeight + Math.max(insets.bottom, 8) + 28;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: scrollBottomPad }]}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} activeOpacity={0.8} onPress={handleBack}>
            <Ionicons name="arrow-back" size={24} color="#172133" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Trợ giúp</Text>
        </View>

        {/* Hero gọn — một hàng, không chiếm nửa màn hình */}
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroHeadsetCircle}>
              <Ionicons name="headset" size={36} color="#C65A00" />
            </View>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroTitle}>Hỗ trợ nhanh chóng</Text>
              <Text style={styles.heroDesc}>
                Xem FAQ, gửi email hoặc mở trợ lý AI (KAI) từ nút ở thanh điều hướng bên dưới.
              </Text>
            </View>
          </View>
          <View style={styles.quickActions}>
            <Pressable style={styles.quickChip} onPress={handleOpenFaq}>
              <Feather name="help-circle" size={16} color="#4F46E5" />
              <Text style={styles.quickChipText}>FAQ</Text>
            </Pressable>
            <Pressable style={styles.quickChip} onPress={handleSendEmail}>
              <Ionicons name="mail-outline" size={16} color="#4F46E5" />
              <Text style={styles.quickChipText}>Email</Text>
            </Pressable>
          </View>
        </View>

        {/* Một vùng KAI duy nhất — không lặp với tab Trợ lý AI */}
        <View style={styles.kaiCard}>
          <View style={styles.kaiHeader}>
            <View style={styles.kaiIconWrap}>
              <Ionicons name="sparkles" size={18} color="#6366F1" />
            </View>
            <View style={styles.kaiHeaderText}>
              <Text style={styles.kaiTitle}>KAI — trợ lý AI</Text>
              <Text style={styles.kaiDesc}>Hỏi đáp nhanh, gợi ý cách dùng ứng dụng.</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.kaiButton} activeOpacity={0.86} onPress={handleOpenKai}>
            <Text style={styles.kaiButtonText}>Mở KAI</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionCard}>
          <TouchableOpacity
            style={[styles.optionRow, styles.optionRowBorder]}
            activeOpacity={0.82}
            onPress={handleOpenBenefits}
          >
            <View style={styles.optionLeft}>
              <View style={styles.optionIconWrap}>
                <Ionicons name="thumbs-up" size={19} color="#4F46E5" />
              </View>
              <Text style={styles.optionLabel}>Lợi ích khi dùng CastNow</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#98A2B3" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.optionRow} activeOpacity={0.82} onPress={handleOpenFaq}>
            <View style={styles.optionLeft}>
              <View style={styles.optionIconWrap}>
                <Feather name="help-circle" size={19} color="#6366F1" />
              </View>
              <Text style={styles.optionLabel}>Câu hỏi thường gặp</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#98A2B3" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.emailCard} activeOpacity={0.82} onPress={handleSendEmail}>
          <Text style={styles.emailLabel}>Gửi email</Text>
          <View style={styles.emailRight}>
            <Text style={styles.emailValue} numberOfLines={1}>
              support@castnow.vn
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#98A2B3" />
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },

  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  headerTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    color: "#172133",
    letterSpacing: -0.3,
  },

  heroCard: {
    backgroundColor: "#FCFCFC",
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#F0F0F0",
    marginBottom: 14,
    shadowColor: "#101828",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  heroHeadsetCircle: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: "#FFF6EE",
    alignItems: "center",
    justifyContent: "center",
  },

  heroTextCol: {
    flex: 1,
    minWidth: 0,
  },

  heroTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    color: "#182230",
    marginBottom: 4,
  },

  heroDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: "#667085",
  },

  quickActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },

  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#FFF4EC",
  },

  quickChipText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#4F46E5",
  },

  kaiCard: {
    backgroundColor: "#DDF3E6",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#B8E8CE",
    padding: 16,
    marginBottom: 14,
  },

  kaiHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  kaiIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "#FFF5EC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  kaiHeaderText: {
    flex: 1,
    minWidth: 0,
  },

  kaiTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: "#047857",
    marginBottom: 4,
  },

  kaiDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: "#4B5563",
  },

  kaiButton: {
    marginTop: 14,
    height: 48,
    borderRadius: 999,
    backgroundColor: "#0DCB58",
    alignItems: "center",
    justifyContent: "center",
  },

  kaiButtonText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBECEF",
    overflow: "hidden",
    marginBottom: 14,
    shadowColor: "#101828",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },

  optionRow: {
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  optionRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F1F2F4",
  },

  optionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },

  optionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "#FFF6EF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  optionLabel: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
    color: "#344054",
    flex: 1,
  },

  emailCard: {
    minHeight: 64,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBECEF",
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#101828",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },

  emailLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#344054",
  },

  emailRight: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    marginLeft: 12,
    gap: 4,
  },

  emailValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4F46E5",
    flexShrink: 1,
    textAlign: "right",
  },
});

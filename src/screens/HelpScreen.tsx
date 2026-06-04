import { Feather, Ionicons } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { useLocale } from "../contexts/LocaleContext";

export default function HelpScreen() {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const tabNav = navigation.getParent();
  const [faqExpanded, setFaqExpanded] = useState<string | null>("1");

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("AccountMain");
  };

  const handleOpenKai = () => {
    tabNav?.navigate("Assistant");
  };

  const handleOpenBenefits = () => {
    Alert.alert(t("account.aboutTitle"), t("account.comingSoon"));
  };

  const focusFaq = () => {
    setFaqExpanded("1");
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
          <Text style={styles.headerTitle}>{t("misc.helpTitle")}</Text>
        </View>

        {/* Hero gọn — một hàng, không chiếm nửa màn hình */}
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroHeadsetCircle}>
              <Ionicons name="headset" size={36} color="#C65A00" />
            </View>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroTitle}>{t("help.heroTitle")}</Text>
              <Text style={styles.heroDesc}>{t("help.heroDesc")}</Text>
            </View>
          </View>
          <View style={styles.quickActions}>
            <Pressable style={styles.quickChip} onPress={focusFaq}>
              <Feather name="help-circle" size={16} color="#4F46E5" />
              <Text style={styles.quickChipText}>{t("help.faq")}</Text>
            </Pressable>
            <Pressable style={styles.quickChip} onPress={handleSendEmail}>
              <Ionicons name="mail-outline" size={16} color="#4F46E5" />
              <Text style={styles.quickChipText}>{t("help.email")}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.faqCard}>
          <Text style={styles.faqSectionTitle}>{t("help.faqSectionTitle")}</Text>
          <Text style={styles.faqSectionSub}>{t("help.faqSectionSub")}</Text>
          {(["1", "2", "3"] as const).map((id) => {
            const open = faqExpanded === id;
            return (
              <Pressable
                key={id}
                style={({ pressed }) => [styles.faqRow, pressed && styles.faqRowPressed]}
                onPress={() => setFaqExpanded(open ? null : id)}
              >
                <View style={styles.faqQWrap}>
                  <Text style={styles.faqQ}>
                    {id === "1" ? t("help.faq1q") : id === "2" ? t("help.faq2q") : t("help.faq3q")}
                  </Text>
                  <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color="#64748B" />
                </View>
                {open ? (
                  <Text style={styles.faqA}>
                    {id === "1" ? t("help.faq1a") : id === "2" ? t("help.faq2a") : t("help.faq3a")}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Một vùng KAI duy nhất — không lặp với tab Trợ lý AI */}
        <View style={styles.kaiCard}>
          <View style={styles.kaiHeader}>
            <View style={styles.kaiIconWrap}>
              <Ionicons name="sparkles" size={18} color="#6366F1" />
            </View>
            <View style={styles.kaiHeaderText}>
              <Text style={styles.kaiTitle}>{t("help.kaiTitle")}</Text>
              <Text style={styles.kaiDesc}>{t("help.kaiDesc")}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.kaiButton} activeOpacity={0.86} onPress={handleOpenKai}>
            <Text style={styles.kaiButtonText}>{t("help.kaiOpen")}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionCard}>
          <TouchableOpacity style={styles.optionRow} activeOpacity={0.82} onPress={handleOpenBenefits}>
            <View style={styles.optionLeft}>
              <View style={styles.optionIconWrap}>
                <Ionicons name="thumbs-up" size={19} color="#4F46E5" />
              </View>
              <Text style={styles.optionLabel}>{t("help.benefits")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#98A2B3" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.emailCard} activeOpacity={0.82} onPress={handleSendEmail}>
          <Text style={styles.emailLabel}>{t("help.sendEmail")}</Text>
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

  faqCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBECEF",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    marginBottom: 14,
    shadowColor: "#101828",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },

  faqSectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#182230",
    marginBottom: 6,
    letterSpacing: -0.2,
  },

  faqSectionSub: {
    fontSize: 13,
    lineHeight: 19,
    color: "#667085",
    marginBottom: 10,
    fontWeight: "600",
  },

  faqRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#F1F2F4",
    paddingVertical: 12,
  },

  faqRowPressed: {
    backgroundColor: "rgba(79, 70, 229, 0.04)",
  },

  faqQWrap: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },

  faqQ: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    color: "#344054",
    lineHeight: 20,
  },

  faqA: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: "#475467",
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

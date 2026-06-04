import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { localeDisplayName } from "../i18n/translate";
import { useUser } from "../contexts/UserContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";

const C = {
  bg: "#F7F7F8",
  card: "#FFFFFF",
  label: "#111827",
  accent: "#FF7A00",
  iconBg: "#FFF4EC",
  separator: "#EFEFEF",
  chevron: "#FF7A00",
};

type RowNavProps = {
  icon: React.ReactNode;
  label: string;
  value?: React.ReactNode;
  showChevron?: boolean;
  onPress: () => void;
  isLast?: boolean;
};

function SettingsRow({ icon, label, value, showChevron = true, onPress, isLast }: RowNavProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, !isLast && styles.rowBorder, pressed && styles.rowPressed]}
    >
      <View style={styles.rowLeft}>
        <View style={styles.iconWrap}>{icon}</View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <View style={styles.rowRight}>
        {value}
        {showChevron ? <Ionicons name="chevron-forward" size={20} color={C.chevron} /> : null}
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { user, logout } = useUser();
  const { locale, t } = useLocale();

  useFocusEffect(
    useCallback(() => {
      const tabNav = navigation.getParent();
      tabNav?.setOptions({ tabBarStyle: { display: "none" } });
      return () => tabNav?.setOptions({ tabBarStyle: undefined });
    }, [navigation]),
  );

  const onCountry = () => {
    Alert.alert(t("settings.countryAlertTitle"), t("settings.countryAlertMsg"), [
      { text: t("common.close") },
    ]);
  };

  const onLanguage = () => {
    navigation.navigate("LanguageSelect");
  };

  const onLogout = () => {
    if (!user?.authUid) {
      Alert.alert(t("common.castnow"), t("settings.notLoggedIn"));
      return;
    }
    Alert.alert(t("settings.logoutConfirmTitle"), t("settings.logoutConfirmMsg"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("settings.logout"),
        style: "destructive",
        onPress: () => {
          logout().catch(() => {});
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { paddingTop: insets.top }]} edges={["left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={C.label} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("settings.title")}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <SettingsRow
            icon={<MaterialCommunityIcons name="flag-outline" size={22} color={C.accent} />}
            label={t("settings.country")}
            value={
              <View style={styles.valueRow}>
                <Text style={styles.flagEmoji} allowFontScaling={false}>
                  🇻🇳
                </Text>
                <Text style={styles.valueText}>{t("settings.countryValue")}</Text>
              </View>
            }
            onPress={onCountry}
            isLast={false}
          />
          <SettingsRow
            icon={<MaterialCommunityIcons name="translate" size={22} color={C.accent} />}
            label={t("settings.language")}
            value={<Text style={styles.valueText}>{localeDisplayName(locale, locale)}</Text>}
            onPress={onLanguage}
            isLast={false}
          />
          <SettingsRow
            icon={<MaterialCommunityIcons name="door-open" size={22} color={C.accent} />}
            label={t("settings.logout")}
            showChevron={false}
            onPress={onLogout}
            isLast
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: C.label,
    letterSpacing: -0.3,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.06)",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
    minHeight: 60,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.separator,
  },
  rowPressed: {
    backgroundColor: "rgba(0,0,0,0.03)",
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
    gap: 14,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: C.iconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: C.label,
    flex: 1,
  },
  rowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  flagEmoji: {
    fontSize: 18,
  },
  valueText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.accent,
  },
});

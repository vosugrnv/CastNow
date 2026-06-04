import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Toggle = {
  id: string;
  label: string;
  description?: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  initial: boolean;
};

type ActionItem = {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  destructive?: boolean;
  action: () => void;
};

export default function WorkerSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale, setLocale } = useLocale();

  const notifToggles: Toggle[] = useMemo(
    () => [
      {
        id: "n_new_job",
        label: t("worker.settings.notifNewJob"),
        description: t("worker.settings.notifNewJobDesc"),
        icon: "bell-ring-outline",
        initial: true,
      },
      {
        id: "n_chat",
        label: t("worker.settings.notifChat"),
        description: t("worker.settings.notifChatDesc"),
        icon: "chat-outline",
        initial: true,
      },
      {
        id: "n_payment",
        label: t("worker.settings.notifWallet"),
        description: t("worker.settings.notifWalletDesc"),
        icon: "wallet-outline",
        initial: true,
      },
      {
        id: "n_promo",
        label: t("worker.settings.notifPromo"),
        description: t("worker.settings.notifPromoDesc"),
        icon: "tag-outline",
        initial: false,
      },
    ],
    [t],
  );

  const privacyToggles: Toggle[] = useMemo(
    () => [
      {
        id: "p_share_location",
        label: t("worker.settings.privacyLocation"),
        description: t("worker.settings.privacyLocationDesc"),
        icon: "map-marker-outline",
        initial: true,
      },
      {
        id: "p_show_phone",
        label: t("worker.settings.privacyPhone"),
        description: t("worker.settings.privacyPhoneDesc"),
        icon: "phone-outline",
        initial: true,
      },
    ],
    [t],
  );

  const [notifs, setNotifs] = useState<Record<string, boolean>>(
    Object.fromEntries(notifToggles.map((item) => [item.id, item.initial])),
  );
  const [privacy, setPrivacy] = useState<Record<string, boolean>>(
    Object.fromEntries(privacyToggles.map((item) => [item.id, item.initial])),
  );

  const setToggle = (
    src: Record<string, boolean>,
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    id: string,
  ) => {
    setter({ ...src, [id]: !src[id] });
  };

  const accountActions: ActionItem[] = useMemo(
    () => [
      {
        id: "a_password",
        label: t("worker.settings.accountPassword"),
        icon: "key-variant",
        tint: "#0D9488",
        action: () =>
          Alert.alert(t("worker.settings.alertPasswordTitle"), t("worker.settings.alertPasswordBody")),
      },
      {
        id: "a_pin",
        label: t("worker.settings.accountPin"),
        icon: "shield-key-outline",
        tint: "#6366F1",
        action: () => Alert.alert(t("worker.settings.alertPinTitle"), t("worker.settings.alertPinBody")),
      },
      {
        id: "a_export",
        label: t("worker.settings.accountExport"),
        icon: "download-outline",
        tint: "#0EA5E9",
        action: () => Alert.alert(t("worker.settings.alertExportTitle"), t("worker.settings.alertExportBody")),
      },
      {
        id: "a_delete",
        label: t("worker.settings.accountDelete"),
        icon: "trash-can-outline",
        tint: "#DC2626",
        destructive: true,
        action: () =>
          Alert.alert(t("worker.settings.alertDeleteTitle"), t("worker.settings.alertDeleteBody"), [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("worker.common.continue"), style: "destructive" },
          ]),
      },
    ],
    [t],
  );

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.settings.title")}
        subtitle={t("worker.settings.subtitle")}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>{t("worker.settings.sectionNotifications")}</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {notifToggles.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.row, idx < notifToggles.length - 1 && styles.rowDivider]}
            >
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name={item.icon} size={18} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{item.label}</Text>
                {item.description ? <Text style={styles.rowDesc}>{item.description}</Text> : null}
              </View>
              <Switch
                value={notifs[item.id]}
                onValueChange={() => setToggle(notifs, setNotifs, item.id)}
                trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
                thumbColor={notifs[item.id] ? C.primary : "#FFFFFF"}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.settings.sectionPrivacy")}</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {privacyToggles.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.row, idx < privacyToggles.length - 1 && styles.rowDivider]}
            >
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name={item.icon} size={18} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{item.label}</Text>
                {item.description ? <Text style={styles.rowDesc}>{item.description}</Text> : null}
              </View>
              <Switch
                value={privacy[item.id]}
                onValueChange={() => setToggle(privacy, setPrivacy, item.id)}
                trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
                thumbColor={privacy[item.id] ? C.primary : "#FFFFFF"}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.settings.sectionLanguage")}</Text>
        <View style={styles.langRow}>
          {[
            { id: "vi" as const, label: t("worker.settings.langVi") },
            { id: "en" as const, label: t("worker.settings.langEn") },
          ].map((l) => {
            const active = l.id === locale;
            return (
              <Pressable
                key={l.id}
                style={[styles.langBtn, active && styles.langBtnActive]}
                onPress={() => void setLocale(l.id)}
              >
                <Text style={[styles.langText, active && styles.langTextActive]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.settings.sectionAccount")}</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {accountActions.map((a, idx) => (
            <Pressable
              key={a.id}
              style={[styles.row, idx < accountActions.length - 1 && styles.rowDivider]}
              onPress={a.action}
            >
              <View
                style={[
                  styles.rowIcon,
                  { backgroundColor: a.destructive ? "#FEE2E2" : C.primaryFaint },
                ]}
              >
                <MaterialCommunityIcons
                  name={a.icon}
                  size={18}
                  color={a.destructive ? "#DC2626" : a.tint}
                />
              </View>
              <Text style={[styles.rowLabel, a.destructive && { color: "#DC2626" }]}>
                {a.label}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={C.textSubtle} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.versionFooter}>{t("worker.settings.versionText")}</Text>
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
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  card: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { flex: 1, color: C.text, fontSize: 13, fontWeight: "800" },
  rowDesc: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 2 },

  langRow: { flexDirection: "row", gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  langBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  langText: { color: C.textMuted, fontSize: 13, fontWeight: "800" },
  langTextActive: { color: "#FFFFFF" },

  versionFooter: {
    marginTop: 10,
    textAlign: "center",
    color: C.textSubtle,
    fontSize: 11,
    fontWeight: "600",
  },
});

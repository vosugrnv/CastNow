import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import CastNowLogo from "../components/CastNowLogo";
import { useLocale } from "../contexts/LocaleContext";
import { translate } from "../i18n/translate";
import type { AppLocale } from "../i18n/types";
import { castnowCustomer } from "../theme/customerTheme";

type Props = {
  /** Lần đầu mở app — không có nút back */
  variant?: "bootstrap" | "settings";
  onContinue?: () => void;
  onBack?: () => void;
};

const OPTIONS: { id: AppLocale; flag: string }[] = [
  { id: "vi", flag: "🇻🇳" },
  { id: "en", flag: "🇬🇧" },
];

export default function LanguageSelectScreen({
  variant = "bootstrap",
  onContinue,
  onBack,
}: Props) {
  const insets = useSafeAreaInsets();
  const { locale, setLocale } = useLocale();
  const [selected, setSelected] = useState<AppLocale>(locale);
  const [saving, setSaving] = useState(false);

  const previewT = (key: string) => translate(selected, key);

  const onConfirm = async () => {
    setSaving(true);
    try {
      await setLocale(selected);
      onContinue?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[castnowCustomer.gradientStart, castnowCustomer.gradientMid, castnowCustomer.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 12 }]}
      >
        {variant === "settings" && onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color="#FFF" />
          </Pressable>
        ) : (
          <View style={styles.backSpacer} />
        )}

        <View style={styles.logoWrap}>
          <View style={styles.logoGlow} />
          <CastNowLogo size={112} />
        </View>

        <Text style={styles.heroTitle}>{previewT("language.screenTitle")}</Text>
        <Text style={styles.heroSub}>{previewT("language.screenSubtitle")}</Text>
      </LinearGradient>

      <SafeAreaView style={styles.bodySafe} edges={["bottom", "left", "right"]}>
        <View style={styles.body}>
          {OPTIONS.map((opt) => {
            const active = selected === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setSelected(opt.id)}
                style={({ pressed }) => [
                  styles.langCard,
                  active && styles.langCardActive,
                  pressed && styles.langCardPressed,
                ]}
              >
                <Text style={styles.flag} allowFontScaling={false}>
                  {opt.flag}
                </Text>
                <View style={styles.langTextCol}>
                  <Text style={[styles.langName, active && styles.langNameActive]}>
                    {previewT(`language.native.${opt.id}`)}
                  </Text>
                  <Text style={styles.langSub}>
                    {opt.id === "vi" ? "Vietnamese" : "English"}
                  </Text>
                </View>
                <View style={[styles.radio, active && styles.radioOn]}>
                  {active ? <Ionicons name="checkmark" size={16} color="#FFF" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          disabled={saving}
          onPress={() => void onConfirm()}
          style={({ pressed }) => [styles.ctaOuter, pressed && { opacity: 0.92 }]}
        >
          <LinearGradient
            colors={[castnowCustomer.gradientStart, castnowCustomer.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cta}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.ctaText}>{previewT("language.continue")}</Text>
            )}
          </LinearGradient>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: castnowCustomer.canvas,
  },
  hero: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  backSpacer: {
    height: 44,
    marginBottom: 8,
  },
  logoWrap: {
    alignSelf: "center",
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  logoGlow: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFF",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  heroSub: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
    fontWeight: "500",
    paddingHorizontal: 8,
  },
  bodySafe: {
    flex: 1,
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    gap: 14,
  },
  langCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: castnowCustomer.card,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    gap: 14,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 2 },
    }),
  },
  langCardActive: {
    borderColor: castnowCustomer.primary,
    backgroundColor: castnowCustomer.primarySoft,
  },
  langCardPressed: {
    opacity: 0.94,
  },
  flag: {
    fontSize: 36,
  },
  langTextCol: {
    flex: 1,
  },
  langName: {
    fontSize: 18,
    fontWeight: "800",
    color: castnowCustomer.text,
  },
  langNameActive: {
    color: castnowCustomer.primaryDeep,
  },
  langSub: {
    marginTop: 2,
    fontSize: 14,
    color: castnowCustomer.textMuted,
    fontWeight: "500",
  },
  radio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
  },
  radioOn: {
    borderColor: castnowCustomer.primary,
    backgroundColor: castnowCustomer.primary,
  },
  ctaOuter: {
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  cta: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 17,
    fontWeight: "900",
    color: "#FFF",
  },
});

import * as Linking from "expo-linking";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  shouldForceNativeUpdate,
  storeUrlForPlatform,
  type AppNativeVersionPolicy,
} from "../lib/nativeVersionPolicy";
import { fetchAppNativeVersionPolicy } from "../lib/supabaseService";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  bg: castnowCustomer.canvas,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  primary: castnowCustomer.primary,
};

type Props = { children: React.ReactNode };

export function MandatoryNativeUpdateGate({ children }: Props) {
  const { t } = useLocale();
  const [phase, setPhase] = useState<"loading" | "blocked" | "ok">("loading");
  const [policy, setPolicy] = useState<AppNativeVersionPolicy | null>(null);

  const skip =
    __DEV__ ||
    Platform.OS === "web" ||
    process.env.EXPO_PUBLIC_SKIP_FORCE_NATIVE_UPDATE === "1";

  useEffect(() => {
    if (skip) {
      setPhase("ok");
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        if (!isSupabaseConfigured) {
          if (!cancelled) setPhase("ok");
          return;
        }
        const p = await fetchAppNativeVersionPolicy();
        if (cancelled) return;
        if (!p) {
          setPhase("ok");
          return;
        }
        setPolicy(p);
        if (shouldForceNativeUpdate(p)) {
          setPhase("blocked");
        } else {
          setPhase("ok");
        }
      } catch {
        if (!cancelled) setPhase("ok");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [skip]);

  if (skip || phase === "ok") {
    return <>{children}</>;
  }

  if (phase === "loading") {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: C.bg }]} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.loadingTxt}>{t("boot.loading")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const url = policy ? storeUrlForPlatform(policy) : "https://play.google.com/store/apps/details?id=com.castnow";
  const cta =
    Platform.OS === "android" ? t("forceUpdate.ctaPlay") : t("forceUpdate.ctaAppStore");

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: C.bg }]} edges={["top", "bottom"]}>
      <View style={styles.center}>
        <Text style={styles.title}>{t("forceUpdate.title")}</Text>
        <Text style={styles.body}>{t("forceUpdate.body")}</Text>
        <Text style={styles.hint}>{t("forceUpdate.hint")}</Text>
        <Pressable style={styles.btn} onPress={() => void Linking.openURL(url)}>
          <Text style={styles.btnTxt}>{cta}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 16,
  },
  loadingTxt: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 15,
    color: C.muted,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: C.text,
    textAlign: "center",
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: C.muted,
    textAlign: "center",
  },
  hint: {
    fontSize: 14,
    color: C.muted,
    textAlign: "center",
  },
  btn: {
    marginTop: 8,
    backgroundColor: C.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    alignSelf: "stretch",
  },
  btnTxt: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
});

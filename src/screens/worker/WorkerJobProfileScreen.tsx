import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import { ImeSafeTextInput } from "../../components/ImeSafeTextInput";
import { isValidPersonName, usePersonNameInput } from "../../lib/personName";
import { fetchPartnerPublicProfile, updateWorkerWorkPortfolio } from "../../lib/supabaseService";
import { isSupabaseConfigured } from "../../lib/supabase";
import { uploadPartnerPortfolioImage } from "../../lib/uploadUserAvatar";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Field = {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  keyboard?: "default" | "phone-pad" | "numeric";
};

export default function WorkerJobProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { user } = useUser();

  const fields: Field[] = useMemo(
    () => [
      { key: "displayName", label: t("worker.jobProfile.fieldDisplayName"), placeholder: t("worker.jobProfile.placeholderDisplayName") },
      { key: "phone", label: t("worker.jobProfile.fieldPhone"), placeholder: t("worker.jobProfile.placeholderPhone"), keyboard: "phone-pad" },
      { key: "headline", label: t("worker.jobProfile.fieldHeadline"), placeholder: t("worker.jobProfile.placeholderHeadline") },
      { key: "bio", label: t("worker.jobProfile.fieldBio"), placeholder: t("worker.jobProfile.placeholderBio"), multiline: true },
      { key: "experience", label: t("worker.jobProfile.fieldExperience"), placeholder: t("worker.jobProfile.placeholderExperience"), keyboard: "numeric" },
    ],
    [t],
  );

  const displayNameField = usePersonNameInput({
    fieldId: "worker-display-name",
    initialValue: user?.displayName?.trim() ?? "",
    remountToken: user?.authUid ?? "",
  });

  const [values, setValues] = useState<Record<string, string>>({
    phone: "",
    headline: "",
    bio: "",
    experience: "",
  });

  const DEMO_PORTFOLIO = useMemo(
    () => [
      "https://images.unsplash.com/photo-1581578017093-cd30fce4eeb7?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1581094651181-35942459ef62?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1581094271901-8022df4466f9?q=80&w=600&auto=format&fit=crop",
    ],
    [],
  );

  const [portfolioUrls, setPortfolioUrls] = useState<string[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  const [portfolioBusy, setPortfolioBusy] = useState(false);

  useEffect(() => {
    setValues((prev) => ({
      ...prev,
      phone: prev.phone || user?.phoneNumber || "",
    }));
  }, [user?.phoneNumber]);

  const onChange = (key: string, val: string) =>
    setValues((prev) => ({ ...prev, [key]: val }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.authUid) {
        setPortfolioUrls([]);
        setPortfolioLoading(false);
        return;
      }
      if (!isSupabaseConfigured) {
        if (!cancelled) {
          setPortfolioUrls(DEMO_PORTFOLIO);
          setPortfolioLoading(false);
        }
        return;
      }
      setPortfolioLoading(true);
      try {
        const row = await fetchPartnerPublicProfile(user.authUid);
        const urls = row?.workPortfolioUrls?.length ? row.workPortfolioUrls : [];
        if (!cancelled) setPortfolioUrls(urls.length ? urls : []);
      } catch {
        if (!cancelled) setPortfolioUrls([]);
      } finally {
        if (!cancelled) setPortfolioLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.authUid, DEMO_PORTFOLIO]);

  const persistPortfolio = async (next: string[]) => {
    if (!user?.authUid || !isSupabaseConfigured) return;
    await updateWorkerWorkPortfolio(user.authUid, next);
  };

  const addPortfolioPhoto = async () => {
    if (!user?.authUid) {
      Alert.alert(t("worker.jobProfile.alertTitle"), t("worker.jobProfile.needLoginPortfolio"));
      return;
    }
    if (!isSupabaseConfigured) {
      Alert.alert(t("worker.jobProfile.alertTitle"), t("worker.jobProfile.uploadAlertBody"));
      return;
    }
    const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (libPerm.status !== "granted") {
      Alert.alert(t("worker.jobProfile.portfolioAddFailTitle"), t("worker.jobProfile.portfolioAddFailBody"));
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.[0]?.uri) return;
    setPortfolioBusy(true);
    try {
      const asset = picked.assets[0];
      const publicUrl = await uploadPartnerPortfolioImage(user.authUid, asset.uri, asset.mimeType ?? null);
      const next = [...portfolioUrls, publicUrl];
      setPortfolioUrls(next);
      await persistPortfolio(next);
    } catch {
      Alert.alert(t("worker.jobProfile.portfolioAddFailTitle"), t("worker.jobProfile.portfolioAddFailBody"));
    } finally {
      setPortfolioBusy(false);
    }
  };

  const stats = useMemo(
    () => [
      { label: t("worker.jobProfile.statCompleted"), value: "562" },
      { label: t("worker.jobProfile.statRating"), value: "4.8★" },
      { label: t("worker.jobProfile.statTier"), value: "Gold" },
      { label: t("worker.jobProfile.statOnTime"), value: "96%" },
    ],
    [t],
  );

  void displayNameField.tick;

  const onSave = async () => {
    if (!isValidPersonName(displayNameField.getValue())) {
      Alert.alert(t("worker.jobProfile.alertTitle"), t("worker.jobProfile.alertNameShort"));
      return;
    }
    if (!user?.authUid || !isSupabaseConfigured) {
      Alert.alert(t("worker.jobProfile.alertSavedTitle"), t("worker.jobProfile.alertSavedBody"));
      return;
    }
    try {
      await persistPortfolio(portfolioUrls);
      Alert.alert(t("worker.jobProfile.alertSavedTitle"), t("worker.jobProfile.alertSavedBody"));
    } catch {
      Alert.alert(t("worker.jobProfile.alertTitle"), t("worker.jobProfile.portfolioSaveFail"));
    }
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.jobProfile.title")}
        subtitle={t("worker.jobProfile.subtitle")}
        rightLabel={t("worker.common.save")}
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.headCard, workerShadowSoft]}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              {user?.avatarUri ? (
                <Image source={{ uri: user.avatarUri }} style={styles.avatarImg} />
              ) : (
                <MaterialCommunityIcons name="account" size={36} color="#CBD5E1" />
              )}
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headName}>
              {displayNameField.getValue().trim() || t("worker.profile.partnerFallback")}
            </Text>
            <Text style={styles.headHeadline} numberOfLines={2}>
              {values.headline}
            </Text>
            <View style={styles.verifyRow}>
              <Ionicons name="shield-checkmark" size={14} color={C.success} />
              <Text style={styles.verifyText}>{t("worker.jobProfile.verified")}</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          {stats.map((s) => (
            <View key={s.label} style={[styles.statCard, workerShadowSoft]}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.jobProfile.sectionInfo")}</Text>
        <View style={[styles.formCard, workerShadowSoft]}>
          {fields.map((f) => (
            <View key={f.key} style={styles.field}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              {f.key === "displayName" ? (
                <ImeSafeTextInput
                  ref={displayNameField.inputRef}
                  {...displayNameField.imeProps}
                  placeholder={f.placeholder}
                  placeholderTextColor={C.textSubtle}
                  style={styles.input}
                />
              ) : (
                <TextInput
                  value={values[f.key] ?? ""}
                  onChangeText={(text) => onChange(f.key, text)}
                  placeholder={f.placeholder}
                  placeholderTextColor={C.textSubtle}
                  keyboardType={f.keyboard ?? "default"}
                  multiline={f.multiline}
                  style={[styles.input, f.multiline && styles.inputMulti]}
                />
              )}
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.jobProfile.sectionPhotos")}</Text>
        <Text style={styles.albumHint}>{t("worker.jobProfile.albumPublicHint")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {portfolioLoading ? (
            <View style={[styles.portfolio, styles.portfolioLoading]}>
              <ActivityIndicator color={C.primary} />
            </View>
          ) : null}
          {!portfolioLoading
            ? portfolioUrls.map((uri) => <Image key={uri} source={{ uri }} style={styles.portfolio} />)
            : null}
          <Pressable
            style={[styles.uploadBtn, portfolioBusy && styles.uploadBtnDisabled]}
            disabled={portfolioBusy || portfolioLoading}
            onPress={() => void addPortfolioPhoto()}
          >
            {portfolioBusy ? (
              <ActivityIndicator color={C.primary} />
            ) : (
              <>
                <Ionicons name="add" size={26} color={C.primary} />
                <Text style={styles.uploadText}>{t("worker.jobProfile.addPhoto")}</Text>
              </>
            )}
          </Pressable>
        </ScrollView>

        <Pressable style={styles.saveBtn} onPress={onSave}>
          <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />
          <Text style={styles.saveText}>{t("worker.jobProfile.saveProfile")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },

  headCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: workerRadius.xl,
    padding: 14,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 999,
    backgroundColor: C.primarySoft,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  headName: { color: C.text, fontSize: 16, fontWeight: "800" },
  headHeadline: { color: C.textMuted, fontSize: 12, fontWeight: "600", marginTop: 2 },
  verifyRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  verifyText: { color: C.success, fontSize: 11, fontWeight: "800" },

  statsRow: { flexDirection: "row", gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
    gap: 4,
  },
  statValue: { color: C.text, fontSize: 14, fontWeight: "900" },
  statLabel: { color: C.textMuted, fontSize: 10, fontWeight: "700" },

  sectionTitle: { color: C.text, fontSize: 14, fontWeight: "800", marginTop: 6 },
  albumHint: { color: C.textMuted, fontSize: 12, fontWeight: "600", lineHeight: 17 },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 12,
  },
  field: { gap: 6 },
  fieldLabel: { color: C.text, fontSize: 12, fontWeight: "700" },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.text,
    fontSize: 13,
    fontWeight: "600",
  },
  inputMulti: { minHeight: 92, textAlignVertical: "top" },

  portfolio: {
    width: 130,
    height: 130,
    borderRadius: 14,
    backgroundColor: C.surfaceAlt,
  },
  portfolioLoading: { alignItems: "center", justifyContent: "center" },
  uploadBtn: {
    width: 130,
    height: 130,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: C.primaryFaint,
  },
  uploadBtnDisabled: { opacity: 0.6 },
  uploadText: { color: C.primary, fontSize: 12, fontWeight: "800" },

  saveBtn: {
    marginTop: 8,
    height: 50,
    borderRadius: workerRadius.lg,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
});

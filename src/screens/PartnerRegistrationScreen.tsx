import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { CommonActions, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CASTNOW_MODEL_EXPERTISE_OPTIONS, castnowServiceDisplayTitle } from "../data/castnowServices";
import { authNameFieldProps } from "../lib/authFormAutofill";
import { formatErrorMessage } from "../lib/formatErrorMessage";
import { ImeSafeTextInput } from "../components/ImeSafeTextInput";
import { isValidPersonName, sanitizePersonNameInput, usePersonNameInput } from "../lib/personName";
import type { BookingProviderType } from "../lib/bookingTitles";
import { submitPartnerApplication } from "../lib/supabaseService";
import { uploadPartnerRegistrationAsset } from "../lib/uploadUserAvatar";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  line: "#E2E8F0",
  primary: castnowCustomer.primary,
  primaryDeep: castnowCustomer.primaryDeep,
  primarySoft: castnowCustomer.primarySoft,
  orange: castnowCustomer.orange,
};

function onlyDigits(s: string, maxLen: number): string {
  return s.replace(/\D/g, "").slice(0, maxLen);
}

function parseUnsignedInt(s: string): number {
  const n = parseInt(s.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function isValidDob(day: number, month: number, year: number): boolean {
  if (year < 1940 || year > new Date().getFullYear()) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function ageFromDob(day: number, month: number, year: number): number {
  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() + 1;
  if (m < month || (m === month && today.getDate() < day)) age -= 1;
  return age;
}

function findTabNavigator(nav: { getParent?: () => unknown }): { addListener: (e: string, cb: () => void) => () => void; getState: () => { type?: string; index: number; routes: { name?: string }[] } } | null {
  let p: { getParent?: () => unknown; getState?: () => unknown } | undefined = nav as { getParent?: () => unknown };
  p = typeof p.getParent === "function" ? (p.getParent() as typeof p) : undefined;
  for (let i = 0; i < 10 && p; i++) {
    try {
      const st = typeof p.getState === "function" ? (p.getState() as { type?: string }) : null;
      if (st?.type === "tab") {
        return p as {
          addListener: (e: string, cb: () => void) => () => void;
          getState: () => { type?: string; index: number; routes: { name?: string }[] };
        };
      }
    } catch {
      /* ignore */
    }
    p = typeof p.getParent === "function" ? (p.getParent() as typeof p) : undefined;
  }
  return null;
}

export default function PartnerRegistrationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useUser();
  const { t, locale } = useLocale();
  const uid = user?.authUid ?? "";

  const [portraitUri, setPortraitUri] = useState<string | null>(null);
  const [portraitMime, setPortraitMime] = useState<string | null>(null);
  const fullNameField = usePersonNameInput({
    fieldId: "partner-full-name",
    initialValue: user?.displayName?.trim() ?? "",
    remountToken: uid,
  });
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [expertiseId, setExpertiseId] = useState<string | null>(null);
  const [expYears, setExpYears] = useState("");
  const [expMonths, setExpMonths] = useState("");
  const [expertiseOpen, setExpertiseOpen] = useState(false);
  const [registrationKind, setRegistrationKind] = useState<BookingProviderType>("model");
  const [busy, setBusy] = useState(false);

  const leaveRegistration = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("AccountMain");
  };

  useEffect(() => {
    const onBlur = () => {
      setExpertiseOpen(false);
    };
    return navigation.addListener("blur", onBlur);
  }, [navigation]);

  /** Rời tab Tài khoản (vd. sang Trang chủ) trong khi vẫn đang ở form đăng ký → pop về AccountMain để không kẹt form khi quay lại. */
  useEffect(() => {
    const tabNav = findTabNavigator(navigation);
    if (!tabNav) return;

    const onTabState = () => {
      try {
        const state = tabNav.getState();
        if (!state || state.type !== "tab") return;
        const tabName = state.routes[state.index]?.name;
        // Chỉ pop khi còn màn trên stack — tránh POP_TO_TOP khi navigator đã ở root hoặc đã unmount.
        if (tabName !== "Account" && navigation.canGoBack()) {
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: "AccountMain" }],
            }),
          );
        }
      } catch {
        /* ignore */
      }
    };

    return tabNav.addListener("state", onTabState);
  }, [navigation]);

  const expertiseTitle = useMemo(
    () => {
      const s = CASTNOW_MODEL_EXPERTISE_OPTIONS.find((x) => x.id === expertiseId);
      if (!s) return "";
      return castnowServiceDisplayTitle(s, locale);
    },
    [expertiseId, locale],
  );

  const openPortraitPicker = () => {
    if (Platform.OS === "web") {
      void pickPortraitFromSource("library");
      return;
    }

    Alert.alert(t("partner.register.portraitSection"), t("partner.register.portraitPickSheetMsg"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("profile.photoLibrary"), onPress: () => void pickPortraitFromSource("library") },
      ...(Platform.OS === "android" || Platform.OS === "ios"
        ? [{ text: t("profile.camera"), onPress: () => void pickPortraitFromSource("camera") } as const]
        : []),
    ]);
  };

  const pickPortraitFromSource = async (mode: "library" | "camera") => {
    const opts: ImagePicker.ImagePickerOptions = {
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.88,
      mediaTypes: ["images"],
    };

    if (mode === "camera") {
      const camPerm = await ImagePicker.requestCameraPermissionsAsync();
      if (!camPerm.granted) {
        Alert.alert(t("profile.camPermTitle"), t("profile.camPermMsg"));
        return;
      }
    } else {
      const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!libPerm.granted) {
        Alert.alert(t("partner.register.photoPermTitle"), t("partner.register.photoPermMsg"));
        return;
      }
    }

    const result =
      mode === "camera"
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);

    if (result.canceled || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    setPortraitUri(asset.uri);
    setPortraitMime(asset.mimeType ?? null);
  };

  const validationError = (): string | null => {
    if (!uid) return t("partner.register.needLoginErr");
    if (!portraitUri) return t("partner.register.needPortrait");
    if (!isValidPersonName(fullNameField.getValue())) return t("partner.register.nameShort");
    const d = parseUnsignedInt(birthDay) || 0;
    const m = parseUnsignedInt(birthMonth) || 0;
    const y = parseUnsignedInt(birthYear) || 0;
    if (!isValidDob(d, m, y)) return t("partner.register.dobInvalid");
    const age = ageFromDob(d, m, y);
    if (age < 18) return t("partner.register.ageMin");
    if (age > 80) return t("partner.register.ageCheck");
    if (!expertiseId) return t("partner.register.needExpertise");
    const years = parseUnsignedInt(expYears);
    const months = parseUnsignedInt(expMonths);
    if (months > 11) return t("partner.register.expMonthsMax");
    return null;
  };

  const onSubmit = async () => {
    const err = validationError();
    if (err) {
      Alert.alert(t("partner.register.missingTitle"), err);
      return;
    }
    if (!portraitUri || !expertiseId) return;

    setBusy(true);
    try {
      const portraitUrl = await uploadPartnerRegistrationAsset(uid, portraitUri, portraitMime);

      const d = parseUnsignedInt(birthDay);
      const m = parseUnsignedInt(birthMonth);
      const y = parseUnsignedInt(birthYear);
      await submitPartnerApplication({
        userId: uid,
        portraitUrl,
        fullName: sanitizePersonNameInput(fullNameField.getValue()).trim(),
        birthDay: d,
        birthMonth: m,
        birthYear: y,
        expertiseId,
        expertiseTitle,
        experienceYears: parseUnsignedInt(expYears),
        experienceMonths: parseUnsignedInt(expMonths),
        registrationKind,
      });
      await refreshUser();

      Alert.alert(t("partner.register.successTitle"), t("partner.register.successMsg"), [
        { text: t("common.close"), onPress: leaveRegistration },
      ]);
    } catch (e) {
      Alert.alert(t("partner.register.failTitle"), formatErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!uid) {
    return (
      <View style={styles.safe}>
        <View style={styles.headerRow}>
          <Pressable onPress={leaveRegistration} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("partner.register.title")}</Text>
          <View style={styles.headerIconBtn} />
        </View>
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="account-lock-outline" size={56} color={C.muted} />
          <Text style={styles.emptyTitle}>{t("partner.register.needLogin")}</Text>
          <Text style={styles.emptySub}>{t("partner.register.needLoginSub")}</Text>
          <Pressable style={styles.emptyBtn} onPress={leaveRegistration}>
            <Text style={styles.emptyBtnText}>{t("partner.register.back")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          <LinearGradient
            colors={[castnowCustomer.gradientStart, castnowCustomer.gradientMid, castnowCustomer.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroGrad, { paddingTop: insets.top + 6 }]}
          >
            <Pressable onPress={leaveRegistration} hitSlop={12} style={styles.heroBack}>
              <Ionicons name="chevron-back" size={26} color="#FFF" />
            </Pressable>
            <View style={styles.heroIconWrap}>
              <MaterialCommunityIcons name="camera-account" size={32} color="#FFF" />
            </View>
            <Text style={styles.heroTitle}>{t("partner.register.heroTitle")}</Text>
            <Text style={styles.heroSub}>{t("partner.register.heroSub")}</Text>
          </LinearGradient>

          <View style={styles.body}>
            <Text style={styles.sectionLabel}>{t("partner.register.roleLabel")}</Text>
            <View style={styles.roleToggle}>
              <Pressable
                onPress={() => setRegistrationKind("model")}
                style={[styles.rolePill, registrationKind === "model" && styles.rolePillOn]}
              >
                <MaterialCommunityIcons
                  name="face-woman-outline"
                  size={20}
                  color={registrationKind === "model" ? "#FFF" : C.primary}
                />
                <Text style={[styles.rolePillTxt, registrationKind === "model" && styles.rolePillTxtOn]}>
                  {t("partner.register.model")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setRegistrationKind("photographer")}
                style={[styles.rolePill, registrationKind === "photographer" && styles.rolePillOn]}
              >
                <MaterialCommunityIcons
                  name="camera-enhance-outline"
                  size={20}
                  color={registrationKind === "photographer" ? "#FFF" : C.primary}
                />
                <Text style={[styles.rolePillTxt, registrationKind === "photographer" && styles.rolePillTxtOn]}>
                  {t("partner.register.photographer")}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.hintMuted}>
              {registrationKind === "model" ? t("partner.register.modelHint") : t("partner.register.photographerHint")}
            </Text>

            <Text style={styles.sectionLabel}>{t("partner.register.portraitSection")}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("partner.register.portraitPickA11y")}
              style={styles.photoCardSingle}
              onPress={openPortraitPicker}
            >
              {portraitUri ? (
                <Image source={{ uri: portraitUri }} style={styles.photoImg} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons name="person-outline" size={40} color={C.primary} />
                  <Text style={styles.photoCap}>{t("partner.register.portraitPick")}</Text>
                </View>
              )}
            </Pressable>
            <Text style={styles.hint}>{t("partner.register.portraitHint")}</Text>

            <View style={styles.card}>
              <FieldLabel first>{t("partner.register.fullName")}</FieldLabel>
              <ImeSafeTextInput
                ref={fullNameField.inputRef}
                {...fullNameField.imeProps}
                {...authNameFieldProps()}
                placeholder={t("partner.register.fullNamePlaceholder")}
                placeholderTextColor={C.muted}
                style={styles.input}
              />

              <FieldLabel>{t("partner.register.dob")}</FieldLabel>
              <View style={styles.dobRow}>
                <View style={styles.dobChip}>
                  <Text style={styles.dobLbl}>{t("partner.register.day")}</Text>
                  <TextInput
                    value={birthDay}
                    onChangeText={(t) => setBirthDay(onlyDigits(t, 2))}
                    placeholder="DD"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={2}
                  />
                </View>
                <View style={styles.dobChip}>
                  <Text style={styles.dobLbl}>{t("partner.register.month")}</Text>
                  <TextInput
                    value={birthMonth}
                    onChangeText={(t) => setBirthMonth(onlyDigits(t, 2))}
                    placeholder="MM"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={2}
                  />
                </View>
                <View style={[styles.dobChip, styles.dobChipWide]}>
                  <Text style={styles.dobLbl}>{t("partner.register.year")}</Text>
                  <TextInput
                    value={birthYear}
                    onChangeText={(t) => setBirthYear(onlyDigits(t, 4))}
                    placeholder="YYYY"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.dobInput}
                    maxLength={4}
                  />
                </View>
              </View>

              <FieldLabel>{t("partner.register.expertise")}</FieldLabel>
              <Pressable style={styles.selectRow} onPress={() => setExpertiseOpen(true)}>
                <Text style={[styles.selectTxt, !expertiseTitle && styles.selectPh]}>
                  {expertiseTitle || t("partner.register.expertisePick")}
                </Text>
                <Ionicons name="chevron-down" size={20} color={C.muted} />
              </Pressable>

              <FieldLabel>
                {registrationKind === "model" ? t("partner.register.expModel") : t("partner.register.expPhoto")}
              </FieldLabel>
              <View style={styles.expRow}>
                <View style={styles.expCol}>
                  <Text style={styles.expHint}>{t("partner.register.expYears")}</Text>
                  <TextInput
                    value={expYears}
                    onChangeText={(t) => setExpYears(onlyDigits(t, 2))}
                    placeholder="0"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.expCol}>
                  <Text style={styles.expHint}>{t("partner.register.expMonths")}</Text>
                  <TextInput
                    value={expMonths}
                    onChangeText={(t) => setExpMonths(onlyDigits(t, 2))}
                    placeholder="0"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>
            </View>

            <View style={styles.ctaSection}>
              <Pressable
                disabled={busy}
                onPress={() => void onSubmit()}
                style={({ pressed }) => [styles.ctaWrap, pressed && { opacity: 0.92 }]}
              >
                <LinearGradient
                  colors={[castnowCustomer.gradientStart, castnowCustomer.gradientEnd]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cta}
                >
                  {busy ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.ctaTxt}>{t("partner.register.submit")}</Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </ScrollView>

        <Modal visible={expertiseOpen} animationType="slide" transparent>
          <Pressable style={styles.modalOverlay} onPress={() => setExpertiseOpen(false)}>
            <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalGrab} />
              <Text style={styles.modalTitle}>{t("partner.register.expertiseModalTitle")}</Text>
              <ScrollView style={styles.modalList} keyboardShouldPersistTaps="handled">
                {CASTNOW_MODEL_EXPERTISE_OPTIONS.map((s) => (
                  <Pressable
                    key={s.id}
                    style={[styles.modalRow, expertiseId === s.id && styles.modalRowOn]}
                    onPress={() => {
                      setExpertiseId(s.id);
                      setExpertiseOpen(false);
                    }}
                  >
                    <MaterialCommunityIcons name={s.icon} size={22} color={expertiseId === s.id ? C.primary : C.text} />
                    <Text style={[styles.modalRowTxt, expertiseId === s.id && styles.modalRowTxtOn]}>
                      {castnowServiceDisplayTitle(s, locale)}
                    </Text>
                    {expertiseId === s.id ? <Ionicons name="checkmark-circle" size={22} color={C.primary} /> : null}
                  </Pressable>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    </View>
  );
}

function FieldLabel({ children, first }: { children: React.ReactNode; first?: boolean }) {
  return <Text style={[styles.fieldLabel, first && { marginTop: 0 }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  headerIconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800", color: C.text },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  heroGrad: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  heroBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.35)",
    marginBottom: 12,
  },
  heroTitle: { fontSize: 22, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },
  heroSub: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.95)",
    fontWeight: "500",
    maxWidth: 400,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: C.muted,
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  photoCardSingle: {
    height: 200,
    maxWidth: 220,
    alignSelf: "center",
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
      android: { elevation: 2 },
    }),
  },
  photoImg: { width: "100%", height: "100%" },
  photoPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.primarySoft, gap: 6 },
  photoCap: { fontSize: 13, fontWeight: "700", color: C.primary },
  hint: { fontSize: 13, color: C.muted, marginTop: 10, lineHeight: 18 },
  roleToggle: { flexDirection: "row", gap: 12, marginBottom: 8 },
  rolePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  rolePillOn: { backgroundColor: C.primary, borderColor: C.primary },
  rolePillTxt: { fontSize: 14, fontWeight: "800", color: C.text },
  rolePillTxtOn: { color: "#FFF" },
  hintMuted: { fontSize: 13, color: C.muted, lineHeight: 18, marginBottom: 14 },
  card: {
    marginTop: 20,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
      android: { elevation: 2 },
    }),
  },
  fieldLabel: { fontSize: 14, fontWeight: "700", color: C.text, marginBottom: 8, marginTop: 14 },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    fontSize: 16,
    color: C.text,
    backgroundColor: "#FAFAFA",
  },
  dobRow: { flexDirection: "row", gap: 10 },
  dobChip: { flex: 1 },
  dobChipWide: { flex: 1.4 },
  dobLbl: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 6 },
  dobInput: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    fontSize: 16,
    textAlign: "center",
    color: C.text,
    backgroundColor: "#FAFAFA",
  },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "#FAFAFA",
  },
  selectTxt: { flex: 1, fontSize: 16, color: C.text, fontWeight: "600", paddingRight: 8 },
  selectPh: { color: C.muted, fontWeight: "500" },
  expRow: { flexDirection: "row", gap: 12 },
  expCol: { flex: 1 },
  expHint: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 6 },
  ctaSection: { marginTop: 24 },
  ctaWrap: { borderRadius: 14, overflow: "hidden" },
  cta: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  ctaTxt: { fontSize: 17, fontWeight: "900", color: "#FFF" },
  emptyWrap: { flex: 1, padding: 32, alignItems: "center", justifyContent: "center" },
  emptyTitle: { marginTop: 16, fontSize: 18, fontWeight: "800", color: C.text },
  emptySub: { marginTop: 8, fontSize: 15, color: C.muted, textAlign: "center", lineHeight: 22 },
  emptyBtn: { marginTop: 20, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, backgroundColor: C.orange },
  emptyBtnText: { color: "#FFF", fontWeight: "800", fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalSheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "72%",
    paddingBottom: 24,
  },
  modalGrab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.line,
    marginVertical: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: C.text, paddingHorizontal: 20, marginBottom: 8 },
  modalList: { paddingHorizontal: 12 },
  modalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalRowOn: { backgroundColor: C.primarySoft },
  modalRowTxt: { flex: 1, fontSize: 15, fontWeight: "600", color: C.text },
  modalRowTxtOn: { color: C.primaryDeep },
});

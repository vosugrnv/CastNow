import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../../components/ImeSafeTextInput";
import { persistNewBookingAddress } from "../../lib/bookingAddresses";
import {
  isMapboxGeocodingConfigured,
  searchMapboxAddressSuggestions,
  type MapboxAddressSuggestion,
} from "../../lib/mapboxGeocoding";
import { isValidPersonName, isValidPlaceLabel, usePersonNameInput } from "../../lib/personName";
import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import type { AddressItem } from "../../types/bookingAddress";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "AddAddress">;

/** Tọa độ mặc định (TP.HCM) khi chỉ nhập địa chỉ chữ — backend vẫn nhận lat/lng. */
const DEFAULT_COORDS = { lat: 10.7769, lng: 106.7009 };

function normalizeStoredPhone(raw: string | undefined): string {
  if (!raw?.trim()) return "";
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("84") && d.length >= 10) d = `0${d.slice(2)}`;
  return d;
}

export function AddAddressScreen({ navigation }: Props) {
  const { t } = useLocale();
  const { user } = useUser();

  const contactRemountToken = useMemo(
    () => `${user?.authUid ?? "anon"}-${user?.displayName?.trim() ? "n" : "0"}`,
    [user?.authUid, user?.displayName],
  );
  const labelField = usePersonNameInput({ fieldId: "address-label" });
  const contactField = usePersonNameInput({
    fieldId: "contact-name",
    initialValue: user?.displayName?.trim() ?? "",
    remountToken: contactRemountToken,
  });

  const detailLive = useRef("");
  const detailInputRef = useRef<ImeSafeTextInputHandle>(null);
  const noteLive = useRef("");
  const phoneSeededRef = useRef(false);

  const [imeTick, bumpIme] = useReducer((n) => n + 1, 0);
  const [phone, setPhone] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);
  const [detailQuery, setDetailQuery] = useState("");
  const [addrSuggestions, setAddrSuggestions] = useState<MapboxAddressSuggestion[]>([]);
  const [addrSuggestLoading, setAddrSuggestLoading] = useState(false);
  /** Gợi ý đã chọn — ưu tiên khi lưu; nếu null sẽ forward-geocode từ dòng địa chỉ (Mapbox). */
  const pickedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (phoneSeededRef.current) return;
    const n = normalizeStoredPhone(user?.phoneNumber);
    if (n.length >= 10) {
      setPhone(n);
      phoneSeededRef.current = true;
    }
  }, [user?.phoneNumber]);

  useEffect(() => {
    if (!isMapboxGeocodingConfigured()) {
      setAddrSuggestions([]);
      return;
    }
    const q = detailQuery.trim();
    if (q.length < 3) {
      setAddrSuggestions([]);
      return;
    }
    suggestAbortRef.current?.abort();
    const ac = new AbortController();
    suggestAbortRef.current = ac;
    const timer = setTimeout(() => {
      setAddrSuggestLoading(true);
      void searchMapboxAddressSuggestions(q, { limit: 6, signal: ac.signal })
        .then((rows) => {
          if (!ac.signal.aborted) setAddrSuggestions(rows);
        })
        .catch(() => {
          if (!ac.signal.aborted) setAddrSuggestions([]);
        })
        .finally(() => {
          if (!ac.signal.aborted) setAddrSuggestLoading(false);
        });
    }, 420);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [detailQuery]);

  const addressDetailStyle = useMemo(() => [styles.input, styles.textArea], []);
  const addressNoteStyle = useMemo(() => [styles.input, styles.textAreaSmall], []);

  const isPhoneValid = useMemo(() => /^0\d{9,10}$/.test(phone.replace(/[^\d]/g, "")), [phone]);
  const canSave = useMemo(() => {
    void imeTick;
    return (
      isValidPlaceLabel(labelField.getValue()) &&
      isValidPersonName(contactField.getValue()) &&
      detailLive.current.trim().length >= 8 &&
      isPhoneValid
    );
  }, [imeTick, labelField.tick, contactField.tick, phone, isPhoneValid]);

  const goToAddressList = useCallback(
    (saved: AddressItem) => {
      navigation.navigate("AddressSelect", { newAddress: saved });
    },
    [navigation],
  );

  const handleSave = async () => {
    if (!canSave || saveLoading) {
      return;
    }

    const line = detailLive.current.trim();
    let lat = DEFAULT_COORDS.lat;
    let lng = DEFAULT_COORDS.lng;

    if (pickedCoordsRef.current) {
      lat = pickedCoordsRef.current.lat;
      lng = pickedCoordsRef.current.lng;
    } else if (isMapboxGeocodingConfigured()) {
      const hits = await searchMapboxAddressSuggestions(line, { limit: 1 });
      if (!hits[0]) {
        Alert.alert(t("booking.address.geocodeFailTitle"), t("booking.address.geocodeFailBody"));
        return;
      }
      lat = hits[0].lat;
      lng = hits[0].lng;
    }

    const draft: AddressItem = {
      id: `custom-${Date.now()}`,
      label: labelField.getValue().trim(),
      detail: line,
      contactName: contactField.getValue().trim(),
      phone: phone.trim(),
      note: noteLive.current.trim() || undefined,
      lat,
      lng,
    };

    setSaveLoading(true);
    try {
      const { address: saved, remoteSynced } = await persistNewBookingAddress(user?.authUid, draft);
      if (!remoteSynced) {
        Alert.alert(t("booking.address.savePartialTitle"), t("booking.address.savePartialBody"), [
          { text: t("common.ok"), onPress: () => goToAddressList(saved) },
        ]);
      } else {
        goToAddressList(saved);
      }
    } catch {
      Alert.alert(t("booking.address.saveErrorTitle"), t("booking.address.saveErrorBody"));
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t("booking.address.addTitle")}</Text>
            <Text style={styles.subtitle}>{t("booking.address.addSubtitle")}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>{t("booking.address.label")}</Text>
          <ImeSafeTextInput
            ref={labelField.inputRef}
            {...labelField.imeProps}
            placeholder={t("booking.address.labelPlaceholder")}
            placeholderTextColor="#9CA3AF"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>{t("booking.address.detail")}</Text>
          <Text style={styles.hintMuted}>
            {isMapboxGeocodingConfigured()
              ? t("booking.address.addressSearchHint")
              : `${t("booking.address.detailOnlyHint")} ${t("booking.address.addressSearchNoTokenHint")}`}
          </Text>
          <ImeSafeTextInput
            ref={detailInputRef}
            fieldId="address-detail"
            multiline
            placeholder={t("booking.address.detailPlaceholder")}
            placeholderTextColor="#9CA3AF"
            onTyping={(text) => {
              detailLive.current = text;
              setDetailQuery(text);
              pickedCoordsRef.current = null;
              bumpIme();
            }}
            style={addressDetailStyle}
          />
          {isMapboxGeocodingConfigured() && (addrSuggestLoading || addrSuggestions.length > 0) ? (
            <View style={styles.suggestBox}>
              {addrSuggestLoading ? (
                <ActivityIndicator size="small" color={bookingTheme.colors.primary} style={{ padding: 8 }} />
              ) : null}
              {addrSuggestions.map((s) => (
                <Pressable
                  key={s.id}
                  style={styles.suggestRow}
                  onPress={() => {
                    detailInputRef.current?.setNativeValue(s.label);
                    detailLive.current = s.label;
                    setDetailQuery(s.label);
                    pickedCoordsRef.current = { lat: s.lat, lng: s.lng };
                    setAddrSuggestions([]);
                    bumpIme();
                  }}
                >
                  <Text style={styles.suggestRowText} numberOfLines={3}>
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={styles.labelRow}>
            <Text style={styles.fieldLabelInline}>{t("booking.address.contact")}</Text>
            <Ionicons name="create-outline" size={18} color={bookingTheme.colors.textSecondary} />
          </View>
          <ImeSafeTextInput
            ref={contactField.inputRef}
            {...contactField.imeProps}
            placeholder={t("booking.address.contactPlaceholder")}
            placeholderTextColor="#9CA3AF"
            style={styles.input}
          />

          <View style={styles.labelRow}>
            <Text style={styles.fieldLabelInline}>{t("booking.address.phone")}</Text>
            <Ionicons name="create-outline" size={18} color={bookingTheme.colors.textSecondary} />
          </View>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder={t("booking.address.phonePlaceholder")}
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
            style={[styles.input, phone.length > 0 && !isPhoneValid && styles.inputError]}
          />

          <Text style={styles.fieldLabel}>{t("booking.address.note")}</Text>
          <ImeSafeTextInput
            fieldId="address-note"
            multiline
            placeholder={t("booking.address.notePlaceholder")}
            placeholderTextColor="#9CA3AF"
            onTyping={(text) => {
              noteLive.current = text;
            }}
            style={addressNoteStyle}
          />
        </View>

        <Pressable
          style={[styles.primaryBtn, (!canSave || saveLoading) && styles.primaryBtnDisabled]}
          disabled={!canSave || saveLoading}
          onPress={handleSave}
        >
          {saveLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.primaryBtnText}>{t("booking.address.save")}</Text>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            </>
          )}
        </Pressable>
        {saveLoading ? (
          <Text style={styles.saveHint}>{t("booking.address.saving")}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  content: { padding: bookingTheme.spacing.lg, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...bookingShadow,
  },
  title: { fontSize: 22, fontWeight: "800", color: bookingTheme.colors.text },
  subtitle: { fontSize: 13, color: bookingTheme.colors.textSecondary, marginTop: 4 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.lg,
    ...bookingShadow,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    marginBottom: 8,
    marginTop: 12,
  },
  hintMuted: {
    fontSize: 12,
    color: "#94A3B8",
    marginBottom: 8,
    marginTop: -4,
  },
  suggestBox: {
    marginTop: 8,
    maxHeight: 220,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  suggestRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: bookingTheme.colors.border,
  },
  suggestRowText: { fontSize: 14, color: bookingTheme.colors.text },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  fieldLabelInline: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    borderRadius: bookingTheme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: bookingTheme.colors.text,
    backgroundColor: "#FAFAFA",
  },
  inputError: { borderColor: "#DC2626" },
  textArea: { minHeight: 88, textAlignVertical: "top" },
  textAreaSmall: { minHeight: 64, textAlignVertical: "top" },
  primaryBtn: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: bookingTheme.colors.primary,
    paddingVertical: 16,
    borderRadius: bookingTheme.radius.lg,
    minHeight: 54,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  saveHint: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 12,
    color: bookingTheme.colors.textSecondary,
  },
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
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

import { ImeSafeTextInput } from "../../components/ImeSafeTextInput";
import { LocationMapPreview } from "../../components/LocationMapPreview";
import { loadPersistedBookingAddresses, deleteBookingAddress, saveBookingAddressChanges } from "../../lib/bookingAddresses";
import { tryCurrentLocationAddress } from "../../lib/currentLocationAddress";
import {
  isMapboxGeocodingConfigured,
  searchMapboxAddressSuggestions,
  type MapboxAddressSuggestion,
} from "../../lib/mapboxGeocoding";
import { marketplaceJobDisplayTitle, type BookingProviderType } from "../../lib/bookingTitles";
import { parseBudgetVndInput, formatBudgetVndInput, parseBookingScheduleToParts } from "../../lib/jobPublicCode";
import { isValidPersonName, isValidPlaceLabel } from "../../lib/personName";
import { isRuntimeEmulator } from "../../lib/runtimeTargets";
import { isSupabaseConfigured } from "../../lib/supabase";
import { useLocale } from "../../contexts/LocaleContext";
import { getServiceTitle } from "../../i18n/services";
import { useUser } from "../../contexts/UserContext";
import { useMarketplace } from "../../contexts/MarketplaceContext";
import { services } from "../../data/bookingMock";
import type { JobPostDraft } from "../../types/jobPostDraft";
import type { AddressItem } from "../../types/bookingAddress";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "AddressSelect">;

/** Giờ 00–23 (24 giờ). */
const hourOptions = Array.from({ length: 24 }, (_, i) => pad2(i));
/** Phút 00–59 (đủ 60 phút trong giờ; chuẩn HH:mm). */
const minuteOptions = Array.from({ length: 60 }, (_, i) => pad2(i));

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function initialScheduleParts() {
  const now = new Date();
  return {
    day: pad2(now.getDate()),
    month: pad2(now.getMonth() + 1),
    year: String(now.getFullYear()),
    hour: pad2(now.getHours()),
    minute: pad2(now.getMinutes()),
  };
}

const initSchedule = initialScheduleParts();
const dayOptions = Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, "0"));
const monthOptions = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
function buildYearOptions(): string[] {
  const y = new Date().getFullYear();
  return Array.from({ length: 11 }, (_, i) => String(y - 5 + i));
}
const yearOptions = buildYearOptions();
const WHEEL_ITEM_HEIGHT = 38;
const WHEEL_GAP = 8;
const WHEEL_STEP = WHEEL_ITEM_HEIGHT + WHEEL_GAP;
const WHEEL_PADDING_VERTICAL = 66;

export function AddressSelectScreen({ navigation, route }: Props) {
  const selectedService = route.params?.selectedService;
  const editJobId = route.params?.editJobId?.trim();
  const { jobs, refreshMarketplaceRemote } = useMarketplace();
  const { user } = useUser();
  const { t, locale } = useLocale();
  const localizedServiceTitle = selectedService
    ? getServiceTitle(locale, selectedService.id, selectedService.title)
    : null;
  const dayScrollRef = useRef<ScrollView | null>(null);
  const monthScrollRef = useRef<ScrollView | null>(null);
  const yearScrollRef = useRef<ScrollView | null>(null);
  const hourScrollRef = useRef<ScrollView | null>(null);
  const minuteScrollRef = useRef<ScrollView | null>(null);
  const handledAddressIdRef = useRef<string | null>(null);
  const editRemoteRefreshAttempted = useRef(false);
  const [addressList, setAddressList] = useState<AddressItem[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState(initSchedule.day);
  const [selectedMonth, setSelectedMonth] = useState(initSchedule.month);
  const [selectedYear, setSelectedYear] = useState(initSchedule.year);
  const [tempDay, setTempDay] = useState(initSchedule.day);
  const [tempMonth, setTempMonth] = useState(initSchedule.month);
  const [tempYear, setTempYear] = useState(initSchedule.year);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [selectedHour, setSelectedHour] = useState(initSchedule.hour);
  const [selectedMinute, setSelectedMinute] = useState(initSchedule.minute);
  const [tempHour, setTempHour] = useState(initSchedule.hour);
  const [tempMinute, setTempMinute] = useState(initSchedule.minute);
  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);
  const [providerKind, setProviderKind] = useState<BookingProviderType>("model");
  const [budgetInput, setBudgetInput] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    label: "",
    detail: "",
    contactName: "",
    phone: "",
    note: "",
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editAddrSuggestions, setEditAddrSuggestions] = useState<MapboxAddressSuggestion[]>([]);
  const [editAddrSuggestLoading, setEditAddrSuggestLoading] = useState(false);
  /** Khi user chọn dòng gợi ý — null nghĩa là dùng geocode khi lưu hoặc giữ tọa độ cũ. */
  const [editPickedCoords, setEditPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const editSuggestAbortRef = useRef<AbortController | null>(null);
  const [extraReqRemountToken, setExtraReqRemountToken] = useState("");
  const [extraReqInitial, setExtraReqInitial] = useState("");
  const editPrefilledRef = useRef<string | null>(null);
  const extraLive = useRef("");
  const extraRequirementsStyle = useMemo(() => [styles.input, styles.textArea], []);
  const onExtraRequirementsTyping = useCallback((text: string) => {
    extraLive.current = text;
  }, []);
  const parsedBudget = useMemo(() => parseBudgetVndInput(budgetInput), [budgetInput]);
  const selectedAddress = useMemo(
    () => addressList.find((item) => item.id === selectedAddressId),
    [addressList, selectedAddressId]
  );
  const canContinue =
    selectedAddressId.length > 0 &&
    selectedDay.length > 0 &&
    selectedMonth.length > 0 &&
    selectedYear.length > 0 &&
    selectedHour.length > 0 &&
    selectedMinute.length > 0 &&
    parsedBudget != null;

  const openDatePicker = () => {
    setTempDay(selectedDay);
    setTempMonth(selectedMonth);
    setTempYear(selectedYear);
    setIsDatePickerVisible(true);
    setTimeout(() => {
      dayScrollRef.current?.scrollTo({
        y: Math.max(dayOptions.indexOf(selectedDay), 0) * WHEEL_STEP,
        animated: false,
      });
      monthScrollRef.current?.scrollTo({
        y: Math.max(monthOptions.indexOf(selectedMonth), 0) * WHEEL_STEP,
        animated: false,
      });
      yearScrollRef.current?.scrollTo({
        y: Math.max(yearOptions.indexOf(selectedYear), 0) * WHEEL_STEP,
        animated: false,
      });
    }, 0);
  };

  const confirmDatePicker = () => {
    setSelectedDay(tempDay);
    setSelectedMonth(tempMonth);
    setSelectedYear(tempYear);
    setIsDatePickerVisible(false);
  };

  const openTimePicker = () => {
    setTempHour(selectedHour);
    setTempMinute(selectedMinute);
    setIsTimePickerVisible(true);
    setTimeout(() => {
      const hourIndex = Math.max(hourOptions.indexOf(selectedHour), 0);
      const minuteIndex = Math.max(minuteOptions.indexOf(selectedMinute), 0);
      hourScrollRef.current?.scrollTo({ y: hourIndex * WHEEL_STEP, animated: false });
      minuteScrollRef.current?.scrollTo({ y: minuteIndex * WHEEL_STEP, animated: false });
    }, 0);
  };

  const confirmTimePicker = () => {
    setSelectedHour(tempHour);
    setSelectedMinute(tempMinute);
    setIsTimePickerVisible(false);
  };

  const bindWheelScroll =
    (options: string[], onChange: (value: string) => void) =>
    (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      const rawIndex = Math.round(event.nativeEvent.contentOffset.y / WHEEL_STEP);
      const nextIndex = Math.min(Math.max(rawIndex, 0), options.length - 1);
      onChange(options[nextIndex]);
    };

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setAddressesLoading(true);
      try {
        const persisted = await loadPersistedBookingAddresses(user?.authUid);
        if (cancelled) return;

        if (persisted.length > 0) {
          setAddressList(persisted);
          setSelectedAddressId("");
          return;
        }

        const geo = await tryCurrentLocationAddress({
          contactName: user?.displayName,
          phone: user?.phoneNumber,
        });
        if (cancelled) return;

        if (geo) {
          setAddressList([geo]);
          setSelectedAddressId(geo.id);
        } else {
          setAddressList([]);
          setSelectedAddressId("");
        }
      } catch {
        if (!cancelled) {
          setAddressList([]);
          setSelectedAddressId("");
        }
      } finally {
        if (!cancelled) setAddressesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.authUid, user?.displayName, user?.phoneNumber]);

  useEffect(() => {
    const newAddress = route.params?.newAddress;

    if (!newAddress || handledAddressIdRef.current === newAddress.id) {
      return;
    }

    handledAddressIdRef.current = newAddress.id;
    setAddressList((current) => {
      const withoutGeo = current.filter((item) => !item.fromCurrentLocation);
      if (withoutGeo.some((item) => item.id === newAddress.id)) {
        return withoutGeo;
      }
      return [...withoutGeo, newAddress];
    });
    setSelectedAddressId(newAddress.id);
  }, [route.params?.newAddress]);

  useEffect(() => {
    if (!editJobId) {
      editPrefilledRef.current = null;
      editRemoteRefreshAttempted.current = false;
      return;
    }
    if (addressesLoading) return;
    const job = jobs.find((j) => j.id === editJobId);
    if (!job) {
      /** Tránh báo nhầm khi `jobs` chưa hydrate / snapshot chưa về (mảng rỗng tạm thời). */
      if (isSupabaseConfigured && !editRemoteRefreshAttempted.current && jobs.length === 0) {
        editRemoteRefreshAttempted.current = true;
        void refreshMarketplaceRemote();
        return;
      }
      Alert.alert(t("activity.editJobMissingTitle"), t("activity.editJobMissingBody"), [
        { text: t("common.ok"), onPress: () => navigation.goBack() },
      ]);
      return;
    }
    if (job.status !== "open") {
      Alert.alert(t("activity.editUnavailableTitle"), t("activity.editUnavailableBody"), [
        { text: t("common.ok"), onPress: () => navigation.goBack() },
      ]);
      return;
    }
    if (editPrefilledRef.current === editJobId) return;
    editPrefilledRef.current = editJobId;

    const parts = parseBookingScheduleToParts(job.schedule);
    if (parts) {
      setSelectedDay(parts.day);
      setSelectedMonth(parts.month);
      setSelectedYear(parts.year);
      setSelectedHour(parts.hour);
      setSelectedMinute(parts.minute);
    }

    setProviderKind(job.providerType ?? "model");
    setBudgetInput(
      job.budgetTotal != null && job.budgetTotal > 0 ? formatBudgetVndInput(job.budgetTotal) : "",
    );

    const synId = `edit-job-${job.id}`;
    const rawPhone = (job.customerPhone ?? "").replace(/\D/g, "");
    const phoneNorm =
      rawPhone.length >= 10 && rawPhone.startsWith("84")
        ? `0${rawPhone.slice(2)}`
        : (job.customerPhone ?? "").trim() || "";
    const syn: AddressItem = {
      id: synId,
      label: job.addressLabel,
      detail: job.addressDetail,
      lat: job.lat,
      lng: job.lng,
      contactName: job.customerName,
      phone: phoneNorm,
    };
    setAddressList((current) => {
      const rest = current.filter((a) => !a.id.startsWith("edit-job-"));
      return [syn, ...rest];
    });
    setSelectedAddressId(synId);
    const note = (job.note ?? "").trim();
    setExtraReqInitial(note);
    setExtraReqRemountToken(editJobId);
    extraLive.current = note;
  }, [editJobId, addressesLoading, jobs, navigation, refreshMarketplaceRemote, t]);

  const handleUseCurrentLocation = async () => {
    setLocationLoading(true);
    try {
      const geo = await tryCurrentLocationAddress({
        contactName: user?.displayName,
        phone: user?.phoneNumber,
      });
      if (!geo) {
        Alert.alert(t("booking.locationDeniedTitle"), t("booking.locationDenied"));
        return;
      }
      setAddressList((current) => {
        const savedOnly = current.filter((item) => !item.fromCurrentLocation);
        return [geo, ...savedOnly];
      });
      setSelectedAddressId(geo.id);
      if (isRuntimeEmulator()) {
        Alert.alert(t("booking.locationSimulatorTitle"), t("booking.locationSimulatorBody"));
      }
    } finally {
      setLocationLoading(false);
    }
  };

  const phoneDigitsOk = (raw: string) => /^0\d{9,10}$/.test(raw.replace(/[^\d]/g, ""));

  const beginEditAddress = useCallback((item: AddressItem) => {
    setEditingId(item.id);
    setEditAddrSuggestions([]);
    setEditPickedCoords(null);
    let p = (item.phone ?? "").replace(/\D/g, "");
    if (p.startsWith("84") && p.length >= 10) p = `0${p.slice(2)}`;
    setEditDraft({
      label: item.label,
      detail: item.detail,
      contactName: item.contactName ?? "",
      phone: p,
      note: item.note ?? "",
    });
  }, []);

  useEffect(() => {
    if (!editingId || !isMapboxGeocodingConfigured()) {
      setEditAddrSuggestions([]);
      return;
    }
    const q = editDraft.detail.trim();
    if (q.length < 3) {
      setEditAddrSuggestions([]);
      return;
    }
    const editingItem = addressList.find((a) => a.id === editingId);
    const proximity: [number, number] | undefined =
      editingItem &&
      typeof editingItem.lng === "number" &&
      typeof editingItem.lat === "number" &&
      Number.isFinite(editingItem.lng) &&
      Number.isFinite(editingItem.lat)
        ? [editingItem.lng, editingItem.lat]
        : undefined;

    editSuggestAbortRef.current?.abort();
    const ac = new AbortController();
    editSuggestAbortRef.current = ac;
    const timer = setTimeout(() => {
      setEditAddrSuggestLoading(true);
      void searchMapboxAddressSuggestions(q, { limit: 6, proximity, signal: ac.signal })
        .then((rows) => {
          if (!ac.signal.aborted) setEditAddrSuggestions(rows);
        })
        .catch(() => {
          if (!ac.signal.aborted) setEditAddrSuggestions([]);
        })
        .finally(() => {
          if (!ac.signal.aborted) setEditAddrSuggestLoading(false);
        });
    }, 420);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [editingId, editDraft.detail, addressList]);

  const commitEditAddress = useCallback(
    async (prev: AddressItem) => {
      if (
        !isValidPlaceLabel(editDraft.label) ||
        !isValidPersonName(editDraft.contactName) ||
        editDraft.detail.trim().length < 8 ||
        !phoneDigitsOk(editDraft.phone)
      ) {
        Alert.alert(t("booking.address.editInvalidTitle"), t("booking.address.editInvalidBody"));
        return;
      }
      setEditSaving(true);
      try {
        const detailTrim = editDraft.detail.trim();
        const detailChanged = detailTrim !== prev.detail.trim();

        let lat =
          typeof prev.lat === "number" && Number.isFinite(prev.lat) ? prev.lat : undefined;
        let lng =
          typeof prev.lng === "number" && Number.isFinite(prev.lng) ? prev.lng : undefined;

        if (editPickedCoords) {
          lat = editPickedCoords.lat;
          lng = editPickedCoords.lng;
        } else if (isMapboxGeocodingConfigured() && detailChanged) {
          const proximity: [number, number] | undefined =
            typeof prev.lng === "number" &&
            typeof prev.lat === "number" &&
            Number.isFinite(prev.lng) &&
            Number.isFinite(prev.lat)
              ? [prev.lng, prev.lat]
              : undefined;
          const hits = await searchMapboxAddressSuggestions(detailTrim, { limit: 1, proximity });
          if (hits[0]) {
            lat = hits[0].lat;
            lng = hits[0].lng;
          } else {
            Alert.alert(t("booking.address.geocodeFailTitle"), t("booking.address.geocodeFailBody"));
            return;
          }
        }

        const next: AddressItem = {
          ...prev,
          label: editDraft.label.trim(),
          detail: detailTrim,
          contactName: editDraft.contactName.trim(),
          phone: editDraft.phone.trim(),
          note: editDraft.note.trim() || undefined,
          ...(lat != null && lng != null ? { lat, lng } : {}),
        };
        const { address: saved, remoteSynced } = await saveBookingAddressChanges(user?.authUid, prev, next);
        setAddressList((list) => {
          if (prev.fromCurrentLocation && saved.id !== prev.id) {
            return [...list.filter((a) => a.id !== prev.id), saved];
          }
          return list.map((a) => (a.id === prev.id ? saved : a));
        });
        setSelectedAddressId((cur) =>
          cur === prev.id && (saved.id !== prev.id || prev.fromCurrentLocation) ? saved.id : cur,
        );
        setEditingId(null);
        if (!remoteSynced && user?.authUid) {
          Alert.alert(t("booking.address.savePartialTitle"), t("booking.address.savePartialBody"));
        }
      } catch {
        Alert.alert(t("booking.address.saveErrorTitle"), t("booking.address.saveErrorBody"));
      } finally {
        setEditSaving(false);
      }
    },
    [editDraft, editPickedCoords, t, user?.authUid],
  );

  const confirmDeleteAddress = useCallback(
    (item: AddressItem) => {
      Alert.alert(t("booking.address.deleteAddressConfirmTitle"), t("booking.address.deleteAddressConfirmBody"), [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("booking.address.deleteAddressConfirmBtn"),
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await deleteBookingAddress(user?.authUid, item);
                setAddressList((list) => list.filter((a) => a.id !== item.id));
                setSelectedAddressId((cur) => (cur === item.id ? "" : cur));
                setEditingId((cur) => (cur === item.id ? null : cur));
              } catch {
                Alert.alert(t("booking.address.saveErrorTitle"), t("booking.address.saveErrorBody"));
              }
            })();
          },
        },
      ]);
    },
    [t, user?.authUid],
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {editJobId ? t("booking.editScreenTitle") : t("booking.screenTitle")}
            </Text>
          </View>
        </View>

        <View style={styles.providerSection}>
          <Text style={styles.providerPrompt}>{t("booking.providerPrompt")}</Text>
          <View style={styles.providerToggle}>
            <Pressable
              onPress={() => setProviderKind("model")}
              style={[styles.providerPill, providerKind === "model" && styles.providerPillActive]}
            >
              <Text style={[styles.providerPillTxt, providerKind === "model" && styles.providerPillTxtActive]}>
                {t("booking.providerModel")}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setProviderKind("photographer")}
              style={[styles.providerPill, providerKind === "photographer" && styles.providerPillActive]}
            >
              <Text style={[styles.providerPillTxt, providerKind === "photographer" && styles.providerPillTxtActive]}>
                {t("booking.providerPhotographer")}
              </Text>
            </Pressable>
          </View>
        </View>

        {selectedService ? (
          <View style={[styles.selectedServiceCard, styles.selectedServiceAboveBlock]}>
            <Text style={styles.selectedServiceLabel}>{t("booking.selectedCategory")}</Text>
            <Text style={styles.selectedServiceTitle}>{localizedServiceTitle}</Text>
          </View>
        ) : null}

        <Text style={styles.blockTitle}>{t("booking.savedPlaces")}</Text>

        {addressesLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={bookingTheme.colors.primary} />
            <Text style={styles.loadingText}>{t("booking.loadingAddresses")}</Text>
          </View>
        ) : null}

        {!addressesLoading && addressList.length === 0 ? (
          <View style={styles.emptyAddressCard}>
            <Text style={styles.emptyAddressTitle}>{t("booking.noAddressTitle")}</Text>
            <Text style={styles.emptyAddressBody}>{t("booking.noAddressBody")}</Text>
          </View>
        ) : null}

        {addressList.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <View
              key={item.id}
              style={[styles.addressCard, selectedAddressId === item.id && styles.addressCardActive]}
            >
              {!isEditing ? (
                <Pressable
                  style={styles.addressEditBtn}
                  onPress={() => beginEditAddress(item)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t("booking.address.editA11y")}
                >
                  <Ionicons name="create-outline" size={22} color={bookingTheme.colors.primary} />
                </Pressable>
              ) : null}

              <View style={styles.addressRow}>
                <Pressable
                  style={styles.radioHit}
                  onPress={() => {
                    setSelectedAddressId(item.id);
                    setEditingId(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: selectedAddressId === item.id }}
                >
                  <View
                    style={[
                      styles.radioOuter,
                      selectedAddressId === item.id && styles.radioOuterActive,
                    ]}
                  >
                    {selectedAddressId === item.id ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>

                {isEditing ? (
                  <View style={styles.addressEditCol}>
                    <Text style={[styles.editFieldLabel, styles.editFieldLabelFirst]}>
                      {t("booking.address.label")}
                    </Text>
                    <TextInput
                      value={editDraft.label}
                      onChangeText={(v) => setEditDraft((d) => ({ ...d, label: v }))}
                      placeholder={t("booking.address.labelPlaceholder")}
                      placeholderTextColor="#9CA3AF"
                      style={styles.editInput}
                    />
                    <Text style={styles.editFieldLabel}>{t("booking.address.detail")}</Text>
                    {isMapboxGeocodingConfigured() ? (
                      <Text style={styles.editHintMuted}>{t("booking.address.addressSearchHint")}</Text>
                    ) : (
                      <Text style={styles.editHintMuted}>{t("booking.address.addressSearchNoTokenHint")}</Text>
                    )}
                    <TextInput
                      value={editDraft.detail}
                      onChangeText={(v) => {
                        setEditPickedCoords(null);
                        setEditDraft((d) => ({ ...d, detail: v }));
                      }}
                      placeholder={t("booking.address.detailPlaceholder")}
                      placeholderTextColor="#9CA3AF"
                      multiline
                      style={[styles.editInput, styles.editInputArea]}
                    />
                    {isMapboxGeocodingConfigured() && (editAddrSuggestLoading || editAddrSuggestions.length > 0) ? (
                      <View style={styles.editSuggestBox}>
                        {editAddrSuggestLoading ? (
                          <ActivityIndicator
                            size="small"
                            color={bookingTheme.colors.primary}
                            style={{ padding: 8 }}
                          />
                        ) : null}
                        {editAddrSuggestions.map((s) => (
                          <Pressable
                            key={s.id}
                            style={styles.editSuggestRow}
                            onPress={() => {
                              setEditDraft((d) => ({ ...d, detail: s.label }));
                              setEditPickedCoords({ lat: s.lat, lng: s.lng });
                              setEditAddrSuggestions([]);
                            }}
                          >
                            <Text style={styles.editSuggestRowText} numberOfLines={3}>
                              {s.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    <Text style={styles.editFieldLabel}>{t("booking.address.contact")}</Text>
                    <TextInput
                      value={editDraft.contactName}
                      onChangeText={(v) => setEditDraft((d) => ({ ...d, contactName: v }))}
                      placeholder={t("booking.address.contactPlaceholder")}
                      placeholderTextColor="#9CA3AF"
                      style={styles.editInput}
                    />
                    <Text style={styles.editFieldLabel}>{t("booking.address.phone")}</Text>
                    <TextInput
                      value={editDraft.phone}
                      onChangeText={(v) => setEditDraft((d) => ({ ...d, phone: v }))}
                      placeholder={t("booking.address.phonePlaceholder")}
                      placeholderTextColor="#9CA3AF"
                      keyboardType="phone-pad"
                      style={[
                        styles.editInput,
                        editDraft.phone.length > 0 && !phoneDigitsOk(editDraft.phone) && styles.editInputError,
                      ]}
                    />
                    <Text style={styles.editFieldLabel}>{t("booking.address.note")}</Text>
                    <TextInput
                      value={editDraft.note}
                      onChangeText={(v) => setEditDraft((d) => ({ ...d, note: v }))}
                      placeholder={t("booking.address.notePlaceholder")}
                      placeholderTextColor="#9CA3AF"
                      multiline
                      style={[styles.editInput, styles.editInputAreaSmall]}
                    />

                    <View style={styles.editActions}>
                      <Pressable
                        style={[styles.editSaveBtn, editSaving && styles.editSaveBtnDisabled]}
                        disabled={editSaving}
                        onPress={() => void commitEditAddress(item)}
                      >
                        {editSaving ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.editSaveBtnText}>{t("booking.address.saveEdited")}</Text>
                        )}
                      </Pressable>
                      <Pressable style={styles.editDeleteBtn} onPress={() => confirmDeleteAddress(item)}>
                        <Text style={styles.editDeleteBtnText}>{t("booking.address.deleteThisAddress")}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    style={styles.addressTextHit}
                    onPress={() => {
                      setSelectedAddressId(item.id);
                      setEditingId(null);
                    }}
                  >
                    <View style={styles.labelRow}>
                      <Text style={styles.addressLabel}>{item.label}</Text>
                      {item.fromCurrentLocation ? (
                        <View style={styles.geoBadge}>
                          <Text style={styles.geoBadgeText}>GPS</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.addressDetail}>
                      {[item.contactName, item.detail, item.phone].filter(Boolean).join(" - ")}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })}

        {selectedAddress &&
        typeof selectedAddress.lat === "number" &&
        typeof selectedAddress.lng === "number" &&
        Number.isFinite(selectedAddress.lat) &&
        Number.isFinite(selectedAddress.lng) ? (
          <View style={styles.mapSection}>
            <Text style={styles.blockTitle}>{t("booking.mapPreviewTitle")}</Text>
            <View style={styles.mapCard}>
              <LocationMapPreview latitude={selectedAddress.lat} longitude={selectedAddress.lng} />
            </View>
          </View>
        ) : null}

        <Pressable
          style={[styles.useLocationBtn, locationLoading && styles.useLocationBtnDisabled]}
          disabled={locationLoading}
          onPress={handleUseCurrentLocation}
        >
          {locationLoading ? (
            <ActivityIndicator size="small" color={bookingTheme.colors.primary} />
          ) : (
            <Ionicons name="locate-outline" size={18} color={bookingTheme.colors.primary} />
          )}
          <Text style={styles.useLocationText}>{t("booking.useCurrentLocation")}</Text>
        </Pressable>

        <Pressable style={styles.addAddressBtn} onPress={() => navigation.navigate("AddAddress")}>
          <Ionicons name="add" size={18} color={bookingTheme.colors.success} />
          <Text style={styles.addAddressText}>{t("booking.addAddress")}</Text>
        </Pressable>

        <View style={[styles.optionCard, styles.timePickerCard, { marginTop: 22 }]}>
          <Pressable style={styles.timePickerField} onPress={openDatePicker}>
            <Text style={styles.timePickerTitle}>{t("booking.pickDate")}</Text>

            <View style={styles.dateValueWrap}>
              <Text style={styles.timeValueText}>{selectedDay}</Text>
              <View style={styles.timeDivider} />
              <Text style={styles.timeValueText}>{selectedMonth}</Text>
              <View style={styles.timeDivider} />
              <Text style={styles.timeValueText}>{selectedYear}</Text>
            </View>
          </Pressable>
        </View>

        <View style={[styles.optionCard, styles.timePickerCard, { marginTop: 16 }]}>
          <Pressable style={styles.timePickerField} onPress={openTimePicker}>
            <Text style={styles.timePickerTitle}>{t("booking.pickTime")}</Text>

            <View style={styles.timeValueWrap}>
              <Text style={styles.timeValueText}>{selectedHour}</Text>
              <View style={styles.timeDivider} />
              <Text style={styles.timeValueText}>{selectedMinute}</Text>
            </View>
          </Pressable>
        </View>

        <View style={[styles.optionCard, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>{t("booking.budget")}</Text>
          <Text style={styles.fieldHint}>{t("booking.budgetHint")}</Text>
          <TextInput
            value={budgetInput}
            onChangeText={(text) => {
              const digits = text.replace(/[^\d]/g, "");
              if (!digits) {
                setBudgetInput("");
                return;
              }
              const n = Number(digits);
              setBudgetInput(Number.isFinite(n) ? formatBudgetVndInput(n) : "");
            }}
            placeholder={t("booking.budgetPlaceholder")}
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            style={styles.singleLineInput}
          />
          {budgetInput.length > 0 && parsedBudget == null ? (
            <Text style={styles.fieldError}>{t("booking.budgetMinError")}</Text>
          ) : null}
        </View>

        <View style={[styles.optionCard, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>{t("booking.extraRequirements")}</Text>
          <ImeSafeTextInput
            fieldId="booking-extra-requirements"
            multiline
            placeholder={t("booking.extraPlaceholder")}
            placeholderTextColor="#9CA3AF"
            remountToken={extraReqRemountToken}
            initialValue={extraReqInitial}
            onTyping={onExtraRequirementsTyping}
            style={extraRequirementsStyle}
          />
        </View>

        <Pressable
          style={[styles.primaryBtn, !canContinue && styles.primaryBtnDisabled]}
          disabled={!canContinue}
          onPress={() => {
            if (!selectedAddress || parsedBudget == null) return;

            if (editJobId) {
              const j = jobs.find((x) => x.id === editJobId);
              if (!j || j.status !== "open") {
                Alert.alert(t("activity.editUnavailableTitle"), t("activity.editUnavailableBody"));
                return;
              }
              const categoryVi = (j.serviceCategory?.trim() || j.serviceTitle || "casting").trim();
              const jobTitle = marketplaceJobDisplayTitle(providerKind, categoryVi, "vi");
              const jobTitleEn = marketplaceJobDisplayTitle(providerKind, categoryVi, "en");
              const draft: JobPostDraft = {
                providerKind,
                serviceTitle: jobTitle,
                serviceTitleEn: jobTitleEn,
                serviceCategory: categoryVi,
                customerName:
                  user?.displayName?.trim() || selectedAddress.contactName || t("activity.customerFallback"),
                customerPhone:
                  user?.phoneNumber?.trim() || selectedAddress.phone || t("booking.phoneNotSet"),
                addressLabel: selectedAddress.label,
                addressDetail: selectedAddress.detail,
                lat: selectedAddress.lat,
                lng: selectedAddress.lng,
                schedule: `${selectedDay}/${selectedMonth}/${selectedYear} · ${selectedHour}:${selectedMinute}`,
                extraRequirements: extraLive.current.trim(),
                budgetVnd: parsedBudget,
              };
              navigation.navigate("JobPostPayment", {
                draft,
                editJobId,
                editPublicCode: j.publicCode,
              });
              return;
            }

            const categoryVi = selectedService
              ? getServiceTitle("vi", selectedService.id, selectedService.title)
              : localizedServiceTitle?.trim() || "casting";
            const categoryEn = selectedService
              ? getServiceTitle("en", selectedService.id, selectedService.title)
              : categoryVi;
            const jobTitle = marketplaceJobDisplayTitle(providerKind, categoryVi, "vi");
            const draft: JobPostDraft = {
              providerKind,
              serviceTitle: jobTitle,
              serviceTitleEn: marketplaceJobDisplayTitle(providerKind, categoryEn, "en"),
              serviceCategory: categoryVi,
              customerName:
                user?.displayName?.trim() || selectedAddress.contactName || t("activity.customerFallback"),
              customerPhone:
                user?.phoneNumber?.trim() || selectedAddress.phone || t("booking.phoneNotSet"),
              addressLabel: selectedAddress.label,
              addressDetail: selectedAddress.detail,
              lat: selectedAddress.lat,
              lng: selectedAddress.lng,
              schedule: `${selectedDay}/${selectedMonth}/${selectedYear} · ${selectedHour}:${selectedMinute}`,
              extraRequirements: extraLive.current.trim(),
              budgetVnd: parsedBudget,
            };
            navigation.navigate("JobPostPayment", { draft });
          }}
        >
          <Text style={styles.primaryBtnText}>
            {editJobId ? t("booking.continueToSaveEdit") : t("booking.continueToPublish")}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </ScrollView>

      <Modal
        visible={isDatePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsDatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setIsDatePickerVisible(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{t("booking.pickWorkDate")}</Text>

            <View style={styles.wheelWrap}>
              <View pointerEvents="none" style={styles.wheelHighlight} />
              <ScrollView
                ref={dayScrollRef}
                style={styles.wheelColumn}
                contentContainerStyle={styles.wheelColumnContent}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_STEP}
                decelerationRate="fast"
                contentInsetAdjustmentBehavior="never"
                onMomentumScrollEnd={bindWheelScroll(dayOptions, setTempDay)}
              >
                {dayOptions.map((day) => (
                  <View key={day} style={styles.wheelItem}>
                    <Text style={[styles.wheelItemText, tempDay === day && styles.wheelItemTextActive]}>
                      {day}
                    </Text>
                  </View>
                ))}
              </ScrollView>

              <ScrollView
                ref={monthScrollRef}
                style={styles.wheelColumn}
                contentContainerStyle={styles.wheelColumnContent}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_STEP}
                decelerationRate="fast"
                contentInsetAdjustmentBehavior="never"
                onMomentumScrollEnd={bindWheelScroll(monthOptions, setTempMonth)}
              >
                {monthOptions.map((month) => (
                  <View key={month} style={styles.wheelItem}>
                    <Text style={[styles.wheelItemText, tempMonth === month && styles.wheelItemTextActive]}>
                      {month}
                    </Text>
                  </View>
                ))}
              </ScrollView>

              <ScrollView
                ref={yearScrollRef}
                style={styles.wheelColumn}
                contentContainerStyle={styles.wheelColumnContent}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_STEP}
                decelerationRate="fast"
                contentInsetAdjustmentBehavior="never"
                onMomentumScrollEnd={bindWheelScroll(yearOptions, setTempYear)}
              >
                {yearOptions.map((year) => (
                  <View key={year} style={styles.wheelItem}>
                    <Text style={[styles.wheelItemText, tempYear === year && styles.wheelItemTextActive]}>
                      {year}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            <Pressable style={styles.modalConfirmBtn} onPress={confirmDatePicker}>
              <Text style={styles.modalConfirmText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isTimePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsTimePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setIsTimePickerVisible(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{t("booking.pickTime")}</Text>

            <View style={styles.wheelWrap}>
              <View pointerEvents="none" style={styles.wheelHighlight} />
              <ScrollView
                ref={hourScrollRef}
                style={styles.wheelColumn}
                contentContainerStyle={styles.wheelColumnContent}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_STEP}
                decelerationRate="fast"
                contentInsetAdjustmentBehavior="never"
                onMomentumScrollEnd={bindWheelScroll(hourOptions, setTempHour)}
              >
                {hourOptions.map((hour) => {
                  const isActive = tempHour === hour;
                  return (
                    <View key={hour} style={styles.wheelItem}>
                      <Text style={[styles.wheelItemText, isActive && styles.wheelItemTextActive]}>
                        {hour}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>

              <ScrollView
                ref={minuteScrollRef}
                style={styles.wheelColumn}
                contentContainerStyle={styles.wheelColumnContent}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_STEP}
                decelerationRate="fast"
                contentInsetAdjustmentBehavior="never"
                onMomentumScrollEnd={bindWheelScroll(minuteOptions, setTempMinute)}
              >
                {minuteOptions.map((minute) => {
                  const isActive = tempMinute === minute;
                  return (
                    <View key={minute} style={styles.wheelItem}>
                      <Text style={[styles.wheelItemText, isActive && styles.wheelItemTextActive]}>
                        {minute}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            </View>

            <Pressable style={styles.modalConfirmBtn} onPress={confirmTimePicker}>
              <Text style={styles.modalConfirmText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  scrollView: {
    flex: 1,
    backgroundColor: bookingTheme.colors.background,
  },
  content: {
    flexGrow: 1,
    padding: bookingTheme.spacing.lg,
    paddingTop: 12,
    paddingBottom: 120,
    backgroundColor: bookingTheme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
    marginTop: 4,
  },
  fieldHint: {
    fontSize: 13,
    lineHeight: 18,
    color: bookingTheme.colors.textSecondary,
    marginBottom: 10,
    fontWeight: "500",
  },
  fieldError: {
    fontSize: 12,
    color: "#DC2626",
    marginTop: 6,
    fontWeight: "700",
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: bookingTheme.colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  blockTitle: {
    marginTop: 22,
    marginBottom: 12,
    fontSize: 18,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  providerSection: {
    marginBottom: 14,
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  providerPrompt: {
    fontSize: 15,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 12,
  },
  providerToggle: {
    flexDirection: "row",
    gap: 10,
  },
  providerPill: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: "#F3EEFF",
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
  },
  providerPillActive: {
    backgroundColor: bookingTheme.colors.success,
    borderColor: bookingTheme.colors.success,
  },
  providerPillTxt: {
    fontWeight: "800",
    fontSize: 14,
    color: bookingTheme.colors.textSecondary,
  },
  providerPillTxtActive: {
    color: "#FFFFFF",
  },
  selectedServiceAboveBlock: {
    marginBottom: 4,
  },
  selectedServiceCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...bookingShadow,
  },
  fieldLabelSpacing: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    marginBottom: 6,
  },
  singleLineInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: bookingTheme.radius.md,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: bookingTheme.colors.text,
  },
  selectedServiceLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    marginBottom: 4,
  },
  selectedServiceTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  addressCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 12,
    position: "relative",
    ...bookingShadow,
  },
  addressEditBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 2,
    padding: 6,
  },
  radioHit: {
    paddingTop: 2,
  },
  addressTextHit: {
    flex: 1,
    minWidth: 0,
  },
  addressEditCol: {
    flex: 1,
    minWidth: 0,
  },
  editFieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  editFieldLabelFirst: {
    marginTop: 0,
  },
  editHintMuted: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: -4,
    marginBottom: 6,
  },
  editSuggestBox: {
    maxHeight: 200,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: "#FAFAFA",
    overflow: "hidden",
    marginBottom: 4,
  },
  editSuggestRow: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: bookingTheme.colors.border,
  },
  editSuggestRowText: { fontSize: 13, color: bookingTheme.colors.text },
  editInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: bookingTheme.radius.md,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: bookingTheme.colors.text,
  },
  editInputArea: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  editInputAreaSmall: {
    minHeight: 56,
    textAlignVertical: "top",
  },
  editInputError: {
    borderColor: "#DC2626",
  },
  editActions: {
    marginTop: 14,
    gap: 10,
  },
  editSaveBtn: {
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.success,
    paddingVertical: 13,
    alignItems: "center",
  },
  editSaveBtnDisabled: { opacity: 0.65 },
  editSaveBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  editDeleteBtn: {
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1.5,
    borderColor: "#DC2626",
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#FEF2F2",
  },
  editDeleteBtnText: { color: "#B91C1C", fontWeight: "800", fontSize: 14 },
  addressCardActive: {
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.success,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingRight: 40,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: bookingTheme.colors.success,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  radioOuterActive: {
    borderColor: bookingTheme.colors.success,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: bookingTheme.colors.success,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  addressLabel: {
    fontSize: 16,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  addressDetail: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: bookingTheme.colors.textSecondary,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  loadingText: {
    color: bookingTheme.colors.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
  emptyAddressCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 8,
    ...bookingShadow,
  },
  emptyAddressTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 6,
  },
  emptyAddressBody: {
    fontSize: 13,
    lineHeight: 19,
    color: bookingTheme.colors.textSecondary,
    fontWeight: "500",
  },
  geoBadge: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  geoBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  mapSection: {
    marginTop: 6,
    marginBottom: 4,
  },
  mapCard: {
    borderRadius: bookingTheme.radius.lg,
    overflow: "hidden",
    ...bookingShadow,
  },
  useLocationBtn: {
    marginTop: 8,
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.primary,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#EEF2FF",
  },
  useLocationBtnDisabled: {
    opacity: 0.7,
  },
  useLocationText: {
    color: bookingTheme.colors.primary,
    fontWeight: "800",
    fontSize: 14,
  },
  addAddressBtn: {
    marginTop: 8,
    borderRadius: bookingTheme.radius.pill,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.success,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  addAddressText: {
    color: bookingTheme.colors.success,
    fontWeight: "800",
    fontSize: 14,
  },
  optionCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  timePickerCard: {
    paddingVertical: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 12,
  },
  timePickerField: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timePickerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  timeValueWrap: {
    minWidth: 116,
    height: 48,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dateValueWrap: {
    minWidth: 168,
    height: 48,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeValueText: {
    fontSize: 22,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  timeDivider: {
    width: 1,
    alignSelf: "stretch",
    backgroundColor: bookingTheme.colors.border,
    marginHorizontal: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.28)",
  },
  modalBackdrop: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
  },
  modalHandle: {
    alignSelf: "center",
    width: 56,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#D1D5DB",
    marginBottom: 18,
  },
  modalTitle: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 18,
  },
  wheelWrap: {
    position: "relative",
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#F8F8FC",
    borderRadius: 22,
    padding: 14,
    maxHeight: 228,
  },
  wheelHighlight: {
    position: "absolute",
    left: 14,
    right: 14,
    top: WHEEL_PADDING_VERTICAL + 14,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 14,
    backgroundColor: "#EEF2FF",
  },
  wheelColumn: {
    flex: 1,
    maxHeight: 200,
  },
  wheelColumnContent: {
    gap: 8,
    paddingVertical: WHEEL_PADDING_VERTICAL,
  },
  wheelItem: {
    minHeight: 38,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  wheelItemText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#A1A1AA",
  },
  wheelItemTextActive: {
    color: bookingTheme.colors.text,
    fontWeight: "800",
  },
  modalConfirmBtn: {
    marginTop: 16,
    minHeight: 50,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  input: {
    minHeight: 50,
    borderRadius: bookingTheme.radius.md,
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
    backgroundColor: "#FAFBFF",
    paddingHorizontal: 14,
    fontSize: 14,
    color: bookingTheme.colors.text,
  },
  textArea: {
    minHeight: 88,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  textAreaNoTopMargin: {
    marginTop: 0,
  },
  primaryBtn: {
    marginTop: 22,
    backgroundColor: bookingTheme.colors.success,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    ...bookingShadow,
  },
  primaryBtnDisabled: {
    opacity: 0.5,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});

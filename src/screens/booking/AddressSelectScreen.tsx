import React, { useEffect, useMemo, useRef, useState } from "react";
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

import { loadPersistedBookingAddresses, pickDefaultAddressId } from "../../lib/bookingAddresses";
import { tryCurrentLocationAddress } from "../../lib/currentLocationAddress";
import { composeBookingDetailsNote, marketplaceJobDisplayTitle, type BookingProviderType } from "../../lib/bookingTitles";
import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useUser } from "../../contexts/UserContext";
import { estimateBudgetFromServicePriceFrom, services } from "../../data/bookingMock";
import type { AddressItem } from "../../types/bookingAddress";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "AddressSelect">;

const hourOptions = ["05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
const minuteOptions = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];
function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function initialScheduleParts() {
  const now = new Date();
  const roundedMinute = Math.min(55, Math.round(now.getMinutes() / 5) * 5);
  return {
    day: pad2(now.getDate()),
    month: pad2(now.getMonth() + 1),
    year: String(now.getFullYear()),
    hour: pad2(now.getHours()),
    minute: pad2(roundedMinute),
  };
}

const initSchedule = initialScheduleParts();
const dayOptions = Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, "0"));
const monthOptions = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const yearOptions = [initSchedule.year, String(Number(initSchedule.year) + 1), String(Number(initSchedule.year) + 2)];
const WHEEL_ITEM_HEIGHT = 38;
const WHEEL_GAP = 8;
const WHEEL_STEP = WHEEL_ITEM_HEIGHT + WHEEL_GAP;
const WHEEL_PADDING_VERTICAL = 66;

export function AddressSelectScreen({ navigation, route }: Props) {
  const selectedService = route.params?.selectedService;
  const { createJobPost } = useMarketplace();
  const { user } = useUser();
  const dayScrollRef = useRef<ScrollView | null>(null);
  const monthScrollRef = useRef<ScrollView | null>(null);
  const yearScrollRef = useRef<ScrollView | null>(null);
  const hourScrollRef = useRef<ScrollView | null>(null);
  const minuteScrollRef = useRef<ScrollView | null>(null);
  const handledAddressIdRef = useRef<string | null>(null);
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
  const [modelCount, setModelCount] = useState("");
  const [modelGender, setModelGender] = useState("");
  const [modelLook, setModelLook] = useState("");
  const [photoStyle, setPhotoStyle] = useState("");
  const [needsRetouch, setNeedsRetouch] = useState("");
  const [locationPref, setLocationPref] = useState("");
  const [gearNeeds, setGearNeeds] = useState("");
  const [extraRequest, setExtraRequest] = useState("");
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
    selectedMinute.length > 0;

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
      const persisted = await loadPersistedBookingAddresses(user?.authUid);
      if (cancelled) return;

      if (persisted.length > 0) {
        setAddressList(persisted);
        setSelectedAddressId(pickDefaultAddressId(persisted));
        setAddressesLoading(false);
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
      setAddressesLoading(false);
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

  const handleUseCurrentLocation = async () => {
    setLocationLoading(true);
    try {
      const geo = await tryCurrentLocationAddress({
        contactName: user?.displayName,
        phone: user?.phoneNumber,
      });
      if (!geo) {
        Alert.alert(
          "Không lấy được vị trí",
          "Hãy bật định vị cho CastNow trong Cài đặt thiết bị, hoặc thêm địa chỉ thủ công.",
        );
        return;
      }
      setAddressList((current) => {
        const savedOnly = current.filter((item) => !item.fromCurrentLocation);
        return [geo, ...savedOnly];
      });
      setSelectedAddressId(geo.id);
    } finally {
      setLocationLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Địa chỉ và thời gian</Text>
          </View>
        </View>

        <View style={styles.providerSection}>
          <Text style={styles.providerPrompt}>Bạn muốn đặt</Text>
          <View style={styles.providerToggle}>
            <Pressable
              onPress={() => setProviderKind("model")}
              style={[styles.providerPill, providerKind === "model" && styles.providerPillActive]}
            >
              <Text style={[styles.providerPillTxt, providerKind === "model" && styles.providerPillTxtActive]}>
                Mẫu ảnh
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setProviderKind("photographer")}
              style={[styles.providerPill, providerKind === "photographer" && styles.providerPillActive]}
            >
              <Text style={[styles.providerPillTxt, providerKind === "photographer" && styles.providerPillTxtActive]}>
                Nhiếp ảnh gia
              </Text>
            </Pressable>
          </View>
        </View>

        {selectedService ? (
          <View style={[styles.selectedServiceCard, styles.selectedServiceAboveBlock]}>
            <Text style={styles.selectedServiceLabel}>Hạng mục đã chọn</Text>
            <Text style={styles.selectedServiceTitle}>{selectedService.title}</Text>
          </View>
        ) : null}

        <Text style={styles.blockTitle}>Địa điểm đã lưu</Text>

        {addressesLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={bookingTheme.colors.primary} />
            <Text style={styles.loadingText}>Đang tải địa chỉ...</Text>
          </View>
        ) : null}

        {!addressesLoading && addressList.length === 0 ? (
          <View style={styles.emptyAddressCard}>
            <Text style={styles.emptyAddressTitle}>Chưa có địa chỉ</Text>
            <Text style={styles.emptyAddressBody}>
              Thêm địa chỉ mới hoặc chọn «Dùng vị trí hiện tại» bên dưới.
            </Text>
          </View>
        ) : null}

        {addressList.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.addressCard, selectedAddressId === item.id && styles.addressCardActive]}
            onPress={() => setSelectedAddressId(item.id)}
          >
            <View style={styles.addressRow}>
              <View
                style={[
                  styles.radioOuter,
                  selectedAddressId === item.id && styles.radioOuterActive,
                ]}
              >
                {selectedAddressId === item.id ? <View style={styles.radioInner} /> : null}
              </View>

              <View style={{ flex: 1 }}>
                <View style={styles.labelRow}>
                  <Text style={styles.addressLabel}>{item.label}</Text>
                  {item.fromCurrentLocation ? (
                    <View style={styles.geoBadge}>
                      <Text style={styles.geoBadgeText}>GPS</Text>
                    </View>
                  ) : item.isDefault ? (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>Mặc định</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.addressDetail}>
                  {[item.contactName, item.detail, item.phone].filter(Boolean).join(" - ")}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}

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
          <Text style={styles.useLocationText}>Dùng vị trí hiện tại</Text>
        </Pressable>

        <Pressable style={styles.addAddressBtn} onPress={() => navigation.navigate("AddAddress")}>
          <Ionicons name="add" size={18} color={bookingTheme.colors.success} />
          <Text style={styles.addAddressText}>Thêm địa chỉ mới</Text>
        </Pressable>

        <View style={[styles.optionCard, styles.timePickerCard, { marginTop: 22 }]}>
          <Pressable style={styles.timePickerField} onPress={openDatePicker}>
            <Text style={styles.timePickerTitle}>Chọn ngày</Text>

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
            <Text style={styles.timePickerTitle}>Chọn giờ làm</Text>

            <View style={styles.timeValueWrap}>
              <Text style={styles.timeValueText}>{selectedHour}</Text>
              <View style={styles.timeDivider} />
              <Text style={styles.timeValueText}>{selectedMinute}</Text>
            </View>
          </Pressable>
        </View>

        <View style={[styles.optionCard, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Yêu cầu thêm</Text>
          {providerKind === "model" ? (
            <>
              <Text style={styles.fieldLabel}>Số lượng mẫu</Text>
              <TextInput
                value={modelCount}
                onChangeText={setModelCount}
                placeholder="Ví dụ: 1–2 người"
                placeholderTextColor="#9CA3AF"
                style={styles.singleLineInput}
              />
              <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Giới tính (nếu có)</Text>
              <TextInput
                value={modelGender}
                onChangeText={setModelGender}
                placeholder="Ví dụ: nữ — hoặc không yêu cầu"
                placeholderTextColor="#9CA3AF"
                style={styles.singleLineInput}
              />
              <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Chiều cao · phong cách · concept</Text>
              <TextInput
                value={modelLook}
                onChangeText={setModelLook}
                placeholder="VD: cao từ 165cm, edgy, concept tối giản..."
                placeholderTextColor="#9CA3AF"
                multiline
                style={[styles.input, styles.textArea, styles.textAreaNoTopMargin]}
              />
            </>
          ) : (
            <>
              <Text style={styles.fieldLabel}>Phong cách chụp</Text>
              <TextInput
                value={photoStyle}
                onChangeText={setPhotoStyle}
                placeholder="Ví dụ: cinematic, catalogue, editorial..."
                placeholderTextColor="#9CA3AF"
                style={styles.singleLineInput}
              />
              <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Hậu kỳ / retouch</Text>
              <TextInput
                value={needsRetouch}
                onChangeText={setNeedsRetouch}
                placeholder="Ví dụ: cần retouch nhẹ ấn định màu / không cần / trao đổi..."
                placeholderTextColor="#9CA3AF"
                style={styles.singleLineInput}
              />
              <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Địa điểm (studio / ngoại cảnh)</Text>
              <TextInput
                value={locationPref}
                onChangeText={setLocationPref}
                placeholder="Studio có sẵn của bạn / cần ngoại cảnh / ..."
                placeholderTextColor="#9CA3AF"
                style={styles.singleLineInput}
              />
              <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Thiết bị</Text>
              <TextInput
                value={gearNeeds}
                onChangeText={setGearNeeds}
                placeholder="Ví dụ: cần strobe · kèm máy phụ..."
                placeholderTextColor="#9CA3AF"
                multiline
                style={[styles.input, styles.textArea, styles.textAreaNoTopMargin]}
              />
            </>
          )}
          <Text style={[styles.fieldLabel, styles.fieldLabelSpacing]}>Chi tiết thêm</Text>
          <TextInput
            value={extraRequest}
            onChangeText={setExtraRequest}
            placeholder={
              providerKind === "model"
                ? "Thời trang mang theo, moodboard link, briefing ekip..."
                : "Brief thương hiệu, moodboard, thời lượng, quyền ảnh..."
            }
            placeholderTextColor="#9CA3AF"
            multiline
            style={[styles.input, styles.textArea, styles.textAreaNoTopMargin]}
          />
        </View>

        <Pressable
          style={[styles.primaryBtn, !canContinue && styles.primaryBtnDisabled]}
          disabled={!canContinue}
          onPress={async () => {
            const categoryTitle = selectedService?.title?.trim() || "casting";
            const jobTitle = marketplaceJobDisplayTitle(providerKind, categoryTitle);
            const detailsNote = composeBookingDetailsNote({
              providerType: providerKind,
              modelCount,
              modelGender,
              modelLook,
              photoStyle,
              needsRetouch,
              locationPref,
              gearNeeds,
              extraFreeText: extraRequest,
            });

            await createJobPost({
              serviceTitle: jobTitle,
              providerType: providerKind,
              serviceCategory: categoryTitle,
              customerName: user?.displayName?.trim() || selectedAddress?.contactName || "Khách hàng",
              customerPhone: user?.phoneNumber?.trim() || selectedAddress?.phone || "Chưa cập nhật",
              addressLabel: selectedAddress?.label ?? "Địa chỉ đã chọn",
              addressDetail: selectedAddress?.detail ?? "",
              lat: selectedAddress?.lat,
              lng: selectedAddress?.lng,
              schedule: `${selectedDay}/${selectedMonth}/${selectedYear} · ${selectedHour}:${selectedMinute}`,
              note: detailsNote,
              budgetTotal: estimateBudgetFromServicePriceFrom(
                services.find((s) => s.id === selectedService?.id)?.priceFrom,
              ),
            });

            const rootTabNavigation = navigation.getParent()?.getParent() as any;
            if (rootTabNavigation?.navigate) {
              Alert.alert(
                "Đăng tin thành công",
                "Tin casting đã được gửi đến mẫu ảnh / ekip phù hợp trong khu vực.",
              );
              rootTabNavigation.navigate("Activity");
              return;
            }

            navigation.navigate("BookingSuccess");
          }}
        >
          <Text style={styles.primaryBtnText}>Đăng công việc</Text>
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
            <Text style={styles.modalTitle}>Chọn ngày làm</Text>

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
            <Text style={styles.modalTitle}>Chọn giờ làm</Text>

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
    paddingBottom: 120,
    backgroundColor: bookingTheme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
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
    ...bookingShadow,
  },
  addressCardActive: {
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.success,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
  defaultBadge: {
    backgroundColor: bookingTheme.colors.mutedGreen,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: bookingTheme.radius.pill,
  },
  defaultBadgeText: {
    color: bookingTheme.colors.success,
    fontSize: 12,
    fontWeight: "800",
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

import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { workers } from "../../data/bookingMock";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "WorkerList">;

export function WorkerListScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Chọn thợ phù hợp</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 18 }}>
          <View style={styles.filterRow}>
            {["Gần nhất", "Đánh giá cao", "Giá tốt", "Đến nhanh"].map((item, index) => (
              <View key={item} style={[styles.filterChip, index === 0 && styles.filterChipActive]}>
                <Text
                  style={[styles.filterChipText, index === 0 && styles.filterChipTextActive]}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>

        {workers.map((worker) => (
          <Pressable
            key={worker.id}
            style={styles.workerCard}
            onPress={() => navigation.navigate("BookingConfirm")}
          >
            <View style={styles.cardTop}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={28} color={bookingTheme.colors.accent} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{worker.name}</Text>
                <Text style={styles.meta}>
                  ⭐ {worker.rating} · {worker.jobs} đơn · {worker.distance}
                </Text>
                <Text style={styles.eta}>{worker.eta}</Text>
              </View>

              <View style={styles.priceWrap}>
                <Text style={styles.price}>{worker.price}</Text>
              </View>
            </View>

            <View style={styles.skillsRow}>
              {worker.skills.map((skill, skillIndex) => (
                <View key={`${worker.id}-${skillIndex}`} style={styles.skillBadge}>
                  <Text style={styles.skillText}>{skill}</Text>
                </View>
              ))}
            </View>

            <View style={styles.cardBottom}>
              <Pressable style={styles.secondaryBtn}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={17}
                  color={bookingTheme.colors.primary}
                />
                <Text style={styles.secondaryBtnText}>Chat</Text>
              </Pressable>

              <Pressable style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Chọn thợ này</Text>
              </Pressable>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  content: { padding: bookingTheme.spacing.lg, paddingBottom: 120 },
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
    fontSize: 28,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  filterRow: {
    flexDirection: "row",
    gap: 10,
    paddingRight: 10,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.surface,
  },
  filterChipActive: {
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  filterChipText: {
    color: bookingTheme.colors.textSecondary,
    fontWeight: "700",
  },
  filterChipTextActive: {
    color: bookingTheme.colors.primary,
  },
  workerCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 14,
    ...bookingShadow,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: bookingTheme.colors.primaryTint,
    justifyContent: "center",
    alignItems: "center",
  },
  name: {
    fontSize: 18,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: bookingTheme.colors.textSecondary,
  },
  eta: {
    marginTop: 4,
    fontSize: 13,
    color: bookingTheme.colors.success,
    fontWeight: "700",
  },
  priceWrap: {
    backgroundColor: bookingTheme.colors.surfaceSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: bookingTheme.radius.md,
  },
  price: {
    color: bookingTheme.colors.accent,
    fontWeight: "800",
    fontSize: 14,
  },
  skillsRow: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  skillBadge: {
    backgroundColor: bookingTheme.colors.background,
    borderRadius: bookingTheme.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  skillText: {
    color: bookingTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  cardBottom: {
    marginTop: 16,
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.primaryTint,
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtnText: {
    color: bookingTheme.colors.primary,
    fontWeight: "800",
  },
  primaryBtn: {
    flex: 1.2,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.success,
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
});

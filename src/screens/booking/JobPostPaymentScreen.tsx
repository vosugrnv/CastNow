import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CommonActions } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useLocale } from "../../contexts/LocaleContext";
import { useMarketplace } from "../../contexts/MarketplaceContext";
import { formatBudgetVndInput } from "../../lib/jobPublicCode";
import { isSupabaseConfigured } from "../../lib/supabase";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "JobPostPayment">;

const money = (n: number) => `${formatBudgetVndInput(n)} đ`;

export function JobPostPaymentScreen({ navigation, route }: Props) {
  const { t } = useLocale();
  const draft = route.params.draft;
  const editJobId = route.params.editJobId?.trim();
  const editPublicCode = route.params.editPublicCode?.trim();
  const { publishCastingJobFromDraft, updateCastingJobOpenFromDraft } = useMarketplace();
  const [publishing, setPublishing] = useState(false);

  const onHeaderBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: "AddressSelect",
            params: editJobId ? { editJobId } : undefined,
          },
        ],
      }),
    );
  };

  const finishPublish = async () => {
    setPublishing(true);
    try {
      if (editJobId) {
        await updateCastingJobOpenFromDraft(editJobId, draft);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [
              {
                name: "CastingSeeking",
                params: { jobId: editJobId, publicCode: editPublicCode || undefined },
              },
            ],
          }),
        );
      } else {
        const job = await publishCastingJobFromDraft(draft);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [
              {
                name: "CastingSeeking",
                params: { jobId: job.id, publicCode: job.publicCode },
              },
            ],
          }),
        );
      }
    } catch (e) {
      Alert.alert(
        t("booking.payment.failTitle"),
        e instanceof Error ? e.message : t("booking.payment.retryLater"),
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={onHeaderBack}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <Text style={styles.title}>
            {editJobId ? t("booking.payment.editTitle") : t("booking.payment.title")}
          </Text>
        </View>

        <View style={[styles.card, bookingShadow]}>
          <Text style={styles.cardLabel}>{t("booking.payment.summary")}</Text>
          <Text style={styles.cardTitle}>{draft.serviceTitle}</Text>
          <Text style={styles.cardMeta}>{draft.schedule}</Text>
          <Text style={styles.cardMeta}>{draft.addressLabel}</Text>
          {draft.extraRequirements.trim() ? (
            <View style={styles.extraReqBlock}>
              <Text style={styles.extraReqLabel}>{t("activity.extraRequirementsLabel")}</Text>
              <Text style={styles.cardNote}>{draft.extraRequirements.trim()}</Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.card, bookingShadow]}>
          <Text style={styles.cardLabel}>{t("booking.payment.escrowLabel")}</Text>
          <Text style={styles.budgetAmount}>{money(draft.budgetVnd)}</Text>
        </View>

        {!isSupabaseConfigured ? <Text style={styles.warn}>{t("booking.payment.demoWarn")}</Text> : null}

        <Pressable
          style={[styles.primaryBtn, publishing && styles.btnDisabled]}
          disabled={publishing}
          onPress={() => void finishPublish()}
        >
          {publishing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="rocket-outline" size={20} color="#fff" />
              <Text style={styles.primaryBtnText}>
                {editJobId ? t("booking.payment.saveEditCta") : t("booking.payment.publishCta")}
              </Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: bookingTheme.colors.surface,
  },
  title: { flex: 1, fontSize: 22, fontWeight: "800", color: bookingTheme.colors.text },
  card: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    marginBottom: 14,
  },
  cardLabel: { fontSize: 13, fontWeight: "700", color: bookingTheme.colors.textSecondary },
  cardTitle: { fontSize: 18, fontWeight: "800", color: bookingTheme.colors.text, marginTop: 6 },
  cardMeta: { fontSize: 14, color: bookingTheme.colors.textSecondary, marginTop: 4 },
  extraReqBlock: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: bookingTheme.colors.border,
  },
  extraReqLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: bookingTheme.colors.textSecondary,
    marginBottom: 6,
  },
  cardNote: { fontSize: 14, color: bookingTheme.colors.text, lineHeight: 20 },
  budgetAmount: {
    fontSize: 28,
    fontWeight: "900",
    color: bookingTheme.colors.primary,
    marginTop: 8,
  },
  warn: { fontSize: 13, color: "#B45309", marginBottom: 12, lineHeight: 18 },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: bookingTheme.colors.primary,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  btnDisabled: { opacity: 0.65 },
});

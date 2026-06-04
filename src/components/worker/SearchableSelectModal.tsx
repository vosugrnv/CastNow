import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { workerColors as C, workerRadius } from "../../theme/workerTheme";

type Props = {
  visible: boolean;
  title: string;
  searchPlaceholder: string;
  emptyText: string;
  options: string[];
  mode: "single" | "multiple";
  /** single mode */
  selectedSingle?: string | null;
  onSelectSingle?: (value: string) => void;
  /** multiple mode — draft until confirm */
  selectedMulti?: Set<string>;
  onConfirmMulti?: (next: Set<string>) => void;
  /** Nút nhanh giữa ô tìm và danh sách: chọn / bỏ chọn toàn bộ `options`. */
  multiToggleAllLabels?: { selectAll: string; deselectAll: string };
  confirmLabel?: string;
  /** Used for multiple mode footer; optional for single */
  cancelLabel?: string;
  onClose: () => void;
};

export function SearchableSelectModal({
  visible,
  title,
  searchPlaceholder,
  emptyText,
  options,
  mode,
  selectedSingle,
  onSelectSingle,
  selectedMulti,
  onConfirmMulti,
  multiToggleAllLabels,
  confirmLabel = "Xong",
  cancelLabel,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [draftMulti, setDraftMulti] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible) {
      setQuery("");
      return;
    }
    if (mode === "multiple" && selectedMulti) {
      setDraftMulti(new Set(selectedMulti));
    }
  }, [visible, mode, selectedMulti]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.toLowerCase().includes(q));
  }, [options, query]);

  const toggleMulti = (item: string) => {
    setDraftMulti((prev) => {
      const n = new Set(prev);
      if (n.has(item)) n.delete(item);
      else n.add(item);
      return n;
    });
  };

  const allOptionsSelected =
    mode === "multiple" &&
    options.length > 0 &&
    options.every((o) => draftMulti.has(o));

  const handleToggleAllOptions = () => {
    if (allOptionsSelected) {
      setDraftMulti(new Set());
    } else {
      setDraftMulti(new Set(options));
    }
  };

  const handleConfirmMulti = () => {
    onConfirmMulti?.(draftMulti);
    onClose();
  };

  const handleSelectSingle = (item: string) => {
    onSelectSingle?.(item);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
              <Ionicons name="close" size={26} color={C.textMuted} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={C.textSubtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={C.textSubtle}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
            />
          </View>

          {mode === "multiple" && multiToggleAllLabels && options.length > 0 ? (
            <Pressable style={styles.toggleAllRow} onPress={handleToggleAllOptions}>
              <Text style={styles.toggleAllText}>
                {allOptionsSelected ? multiToggleAllLabels.deselectAll : multiToggleAllLabels.selectAll}
              </Text>
            </Pressable>
          ) : null}

          <FlatList
            data={filtered}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
            renderItem={({ item }) => {
              if (mode === "single") {
                const active = item === selectedSingle;
                return (
                  <Pressable
                    style={[styles.row, active && styles.rowActive]}
                    onPress={() => handleSelectSingle(item)}
                  >
                    <Text style={[styles.rowText, active && styles.rowTextActive]} numberOfLines={2}>
                      {item}
                    </Text>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={C.primary} /> : null}
                  </Pressable>
                );
              }
              const checked = draftMulti.has(item);
              return (
                <Pressable style={styles.row} onPress={() => toggleMulti(item)}>
                  <Ionicons
                    name={checked ? "checkmark-circle" : "ellipse-outline"}
                    size={22}
                    color={checked ? C.primary : C.textSubtle}
                  />
                  <Text style={styles.rowTextMulti} numberOfLines={2}>
                    {item}
                  </Text>
                </Pressable>
              );
            }}
          />

          {mode === "multiple" ? (
            <View style={styles.footer}>
              <Pressable style={styles.btnGhost} onPress={onClose}>
                <Text style={styles.btnGhostText}>{cancelLabel ?? "Huỷ"}</Text>
              </Pressable>
              <Pressable style={styles.btnPrimary} onPress={handleConfirmMulti}>
                <Text style={styles.btnPrimaryText}>{confirmLabel}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: workerRadius.xl,
    borderTopRightRadius: workerRadius.xl,
    maxHeight: "88%",
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: "800", color: C.text, paddingRight: 8 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.bg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    marginBottom: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: C.text, padding: 0 },
  toggleAllRow: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  toggleAllText: { fontSize: 15, fontWeight: "800", color: C.primary },
  list: { maxHeight: 420 },
  listContent: { paddingBottom: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  rowActive: { backgroundColor: C.primaryFaint },
  rowText: { flex: 1, fontSize: 15, color: C.text, fontWeight: "600" },
  rowTextActive: { color: C.primary },
  rowTextMulti: { flex: 1, fontSize: 15, color: C.text, fontWeight: "500" },
  empty: { textAlign: "center", color: C.textMuted, paddingVertical: 24, fontSize: 14 },
  footer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  btnGhost: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: C.bg,
  },
  btnGhostText: { fontWeight: "700", color: C.textMuted, fontSize: 15 },
  btnPrimary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: C.primary,
  },
  btnPrimaryText: { fontWeight: "800", color: "#fff", fontSize: 15 },
});

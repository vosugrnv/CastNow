import { Pressable, StyleSheet, Text, View } from "react-native";

import type { WorkerChatRow } from "../../hooks/useWorkerChatRows";
import { workerColors as C, workerShadowSoft } from "../../theme/workerTheme";

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

type Props = {
  rows: WorkerChatRow[];
  onRowPress: (pairKey: string) => void;
  formatRelative: (at: number) => string;
  /** Thu nhỏ padding / avatar trên màn nhúng. */
  compact?: boolean;
};

export function WorkerChatInboxRows({
  rows,
  onRowPress,
  formatRelative,
  compact,
}: Props) {
  const avatarSize = compact ? 40 : 48;
  const avatarRadius = avatarSize / 2;

  return (
    <>
      {rows.map((row) => (
        <Pressable
          key={row.pairKey}
          style={({ pressed }) => [
            styles.row,
            compact && styles.rowCompact,
            pressed && styles.rowPressed,
            workerShadowSoft,
          ]}
          onPress={() => onRowPress(row.pairKey)}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.avatar,
              { width: avatarSize, height: avatarSize, borderRadius: avatarRadius },
            ]}
          >
            <Text style={[styles.avatarText, compact && styles.avatarTextCompact]}>
              {getInitials(row.customerName)}
            </Text>
          </View>
          <View style={styles.rowText}>
            <View style={styles.rowTopLine}>
              <Text style={[styles.rowName, compact && styles.rowNameCompact]} numberOfLines={1}>
                {row.customerName}
              </Text>
              <Text style={styles.rowTime}>{formatRelative(row.lastAt)}</Text>
            </View>
            <View style={styles.rowBottomLine}>
              <Text
                style={[styles.rowLast, row.unread > 0 && styles.rowLastUnread]}
                numberOfLines={1}
              >
                {row.lastText}
              </Text>
              {row.unread > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{row.unread > 9 ? "9+" : row.unread}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  rowCompact: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  rowPressed: { opacity: 0.88 },
  avatar: {
    backgroundColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: C.primaryDeep,
    fontSize: 15,
    fontWeight: "800",
  },
  avatarTextCompact: { fontSize: 13 },
  rowText: { flex: 1, minWidth: 0 },
  rowTopLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowName: {
    flex: 1,
    color: C.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  rowNameCompact: { fontSize: 14 },
  rowTime: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  rowBottomLine: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowLast: {
    flex: 1,
    color: C.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },
  rowLastUnread: { color: C.text, fontWeight: "700" },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: C.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
});

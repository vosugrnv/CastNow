import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { AccountStackParamList } from "../navigation/accountStackTypes";
import WorkerTabs from "../navigation/WorkerTabs";

export default function WorkerAppScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={20} color="#0F172A" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>CastNow Partner</Text>
          <Text style={styles.sub}>Quản lý đơn và doanh thu hiệu quả</Text>
        </View>
      </View>
      <View style={styles.content}>
        <WorkerTabs />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F7FB" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E6ECF3",
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EFF5FB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  headerCenter: { flex: 1 },
  title: { color: "#0F172A", fontSize: 17, fontWeight: "800" },
  sub: { color: "#64748B", fontSize: 12, marginTop: 2 },
  content: { flex: 1 },
});

import React from "react";
import { StyleSheet, View } from "react-native";

import WorkerRootStack from "../navigation/WorkerRootStack";

/** Màn nhúng quản lý đơn — không header lồng; điều hướng lùi do màn Đơn hàng (worker.orders). */
export default function WorkerAppScreen() {
  return (
    <View style={styles.root}>
      <WorkerRootStack />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F7FB" },
});

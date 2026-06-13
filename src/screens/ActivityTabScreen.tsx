import React, { useMemo } from "react";
import { RouteProp, useRoute } from "@react-navigation/native";

import { useAppMode } from "../contexts/AppModeContext";
import type { CustomerTabsParamList } from "../navigation/customerTabsTypes";
import WorkerCastingTabStack from "../navigation/WorkerCastingTabStack";

import ActivityScreen from "./ActivityScreen";

/**
 * Tab «Activity»: khách → Hoạt động (tin đã đăng); đối tác CastNow đã duyệt → quản lý chào giá (không cần bật chế độ đối tác trên Trang chủ).
 */
export default function ActivityTabScreen() {
  const route = useRoute<RouteProp<CustomerTabsParamList, "Activity">>();
  const { isWorkerEnabled } = useAppMode();

  const workerOrdersParams = useMemo((): { focusJobId?: string } | undefined => {
    const jid = route.params?.openJobId?.trim();
    return jid ? { focusJobId: jid } : undefined;
  }, [route.params?.openJobId]);

  const stackKey = useMemo(() => {
    const jid = route.params?.openJobId?.trim();
    return jid ? `focus-${jid}` : "default";
  }, [route.params?.openJobId]);

  if (isWorkerEnabled) {
    return (
      <WorkerCastingTabStack workerOrdersParams={workerOrdersParams} stackKey={stackKey} />
    );
  }

  return <ActivityScreen tabActivityOpenJobId={route.params?.openJobId?.trim()} />;
}

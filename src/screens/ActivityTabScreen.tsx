import React, { useMemo } from "react";
import { RouteProp, useRoute } from "@react-navigation/native";

import { useAppMode } from "../contexts/AppModeContext";
import type { CustomerTabsParamList } from "../navigation/customerTabsTypes";
import WorkerCastingTabStack from "../navigation/WorkerCastingTabStack";

import ActivityScreen from "./ActivityScreen";

/**
 * Tab «Activity»: khách → Hoạt động (tin đã đăng); đối tác → quản lý đơn casting.
 */
export default function ActivityTabScreen() {
  const route = useRoute<RouteProp<CustomerTabsParamList, "Activity">>();
  const { mode, isWorkerEnabled } = useAppMode();
  const isWorker = isWorkerEnabled && mode === "worker";

  const workerOrdersParams = useMemo((): { focusJobId?: string } | undefined => {
    const jid = route.params?.openJobId?.trim();
    return jid ? { focusJobId: jid } : undefined;
  }, [route.params?.openJobId]);

  const stackKey = useMemo(() => {
    const jid = route.params?.openJobId?.trim();
    return jid ? `focus-${jid}` : "default";
  }, [route.params?.openJobId]);

  if (isWorker) {
    return (
      <WorkerCastingTabStack workerOrdersParams={workerOrdersParams} stackKey={stackKey} />
    );
  }

  return <ActivityScreen tabActivityOpenJobId={route.params?.openJobId?.trim()} />;
}

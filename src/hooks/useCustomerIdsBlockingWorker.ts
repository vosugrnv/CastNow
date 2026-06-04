import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";

import { isSupabaseConfigured } from "../lib/supabase";
import { listCustomerIdsBlockingWorker } from "../lib/supabaseService";

/** Khách hàng đã chặn đối tác `workerId` — ẩn tin casting mở của các khách đó trên app đối tác. */
export function useCustomerIdsBlockingWorker(workerId: string | undefined): Set<string> {
  const [ids, setIds] = useState<Set<string>>(() => new Set());

  const refresh = useCallback(() => {
    if (!isSupabaseConfigured || !workerId) {
      setIds(new Set());
      return;
    }
    listCustomerIdsBlockingWorker(workerId)
      .then((list) => setIds(new Set(list)))
      .catch(() => {});
  }, [workerId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return ids;
}

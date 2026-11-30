import { useCallback, useEffect, useState } from "react";
import { getProjectDeliveryPolicy, updateProjectDeliveryPolicy } from "../lib/projectApi";
import type { ApiResult } from "../lib/apiRequest";
import type { DeliveryPolicy, DeliveryPolicyUpdate } from "../types/deliveryPolicy";

export type ProjectDeliveryPolicyState = {
  policy: DeliveryPolicy | null;
  loading: boolean;
  saving: boolean;
  error: string;
  reload: () => Promise<void>;
  save: (update: DeliveryPolicyUpdate) => Promise<ApiResult<DeliveryPolicy>>;
};

export function useProjectDeliveryPolicy(projectId: string): ProjectDeliveryPolicyState {
  const [policy, setPolicy] = useState<DeliveryPolicy | null>(null);
  const [loading, setLoading] = useState(Boolean(projectId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!projectId) {
      setPolicy(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    const result = await getProjectDeliveryPolicy(projectId);

    if (result.ok) {
      setPolicy(result.data);
    } else {
      setPolicy(null);
      setError(result.error);
    }

    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!projectId) {
        setPolicy(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      const result = await getProjectDeliveryPolicy(projectId);

      if (cancelled) return;

      if (result.ok) setPolicy(result.data);
      else {
        setPolicy(null);
        setError(result.error);
      }

      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const save = useCallback(async (update: DeliveryPolicyUpdate): Promise<ApiResult<DeliveryPolicy>> => {
    if (!projectId) return { ok: false, error: "Project unavailable.", status: 0 };

    setSaving(true);
    setError("");
    const result = await updateProjectDeliveryPolicy(projectId, update);

    if (result.ok) setPolicy(result.data);
    else setError(result.error);

    setSaving(false);
    return result;
  }, [projectId]);

  return { policy, loading, saving, error, reload, save };
}

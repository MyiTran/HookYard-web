import type { Plan } from "./plan";

export type DeliveryPolicyMode = "default" | "custom";

export type DeliveryPolicy = {
  project_id: string;
  plan: Plan;
  mode: DeliveryPolicyMode;
  timeout_seconds: number;
  retry_delays_seconds: number[];
  max_attempts: number;
  jitter_percent: number;
  lease_seconds: number;
  max_active_deliveries_per_endpoint: number;
  can_customize: boolean;
};

export type DeliveryPolicyUpdate = {
  timeout_seconds: number | null;
  retry_delays_seconds: number[] | null;
};

import type { DeliveryPolicyUpdate } from "../types/deliveryPolicy";

export type DeliveryPolicyDraft = {
  timeoutSeconds: string;
  retryDelaySeconds: string[];
};

export type DeliveryPolicyDraftValidation =
  | { valid: true; value: DeliveryPolicyUpdate }
  | { valid: false; errors: { timeoutSeconds?: string; retryDelaySeconds?: string } };

export type DeliveryPolicyOverrideSelection = {
  timeout: boolean;
  retryDelays: boolean;
};

function readInteger(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateDeliveryPolicyDraft(
  draft: DeliveryPolicyDraft,
  overrides: DeliveryPolicyOverrideSelection = { timeout: true, retryDelays: true },
): DeliveryPolicyDraftValidation {
  const timeout = readInteger(draft.timeoutSeconds);
  const retryDelays = draft.retryDelaySeconds.map(readInteger);
  const errors: { timeoutSeconds?: string; retryDelaySeconds?: string } = {};

  if (overrides.timeout && (timeout === null || timeout < 1 || timeout > 30)) {
    errors.timeoutSeconds = "HTTP timeout must be a whole number from 1 to 30 seconds.";
  }

  if (
    overrides.retryDelays &&
    (retryDelays.length < 1 ||
      retryDelays.length > 7 ||
      retryDelays.some((delay) => delay === null || delay < 1))
  ) {
    errors.retryDelaySeconds = "Add from 1 to 7 positive whole-number retry delays.";
  }

  if (errors.timeoutSeconds || errors.retryDelaySeconds) return { valid: false, errors };

  return {
    valid: true,
    value: {
      timeout_seconds: overrides.timeout ? timeout : null,
      retry_delays_seconds: overrides.retryDelays ? retryDelays as number[] : null,
    },
  };
}

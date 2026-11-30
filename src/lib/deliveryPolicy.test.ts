import { describe, expect, it } from "@jest/globals";
import { validateDeliveryPolicyDraft } from "./deliveryPolicy";

describe("validateDeliveryPolicyDraft", () => {
  it("accepts an integer timeout and one to seven positive integer retry delays", () => {
    expect(validateDeliveryPolicyDraft({ timeoutSeconds: "10", retryDelaySeconds: ["5", "60", "300"] })).toEqual({
      valid: true,
      value: { timeout_seconds: 10, retry_delays_seconds: [5, 60, 300] },
    });
  });

  it.each(["", "0", "31", "1.5", "-1", "five"]) ("rejects invalid timeout %p", (timeoutSeconds) => {
    expect(validateDeliveryPolicyDraft({ timeoutSeconds, retryDelaySeconds: ["5"] })).toEqual(expect.objectContaining({
      valid: false,
      errors: expect.objectContaining({ timeoutSeconds: expect.any(String) }),
    }));
  });

  it.each([[[""]], [["0"]], [["-2"]], [["1.5"]], [["five"]], [[]]])("rejects invalid retry delays %p", (retryDelaySeconds) => {
    expect(validateDeliveryPolicyDraft({ timeoutSeconds: "10", retryDelaySeconds })).toEqual(expect.objectContaining({
      valid: false,
      errors: expect.objectContaining({ retryDelaySeconds: expect.any(String) }),
    }));
  });

  it("rejects more than seven retry delays", () => {
    expect(validateDeliveryPolicyDraft({ timeoutSeconds: "10", retryDelaySeconds: ["1", "2", "3", "4", "5", "6", "7", "8"] })).toEqual(expect.objectContaining({
      valid: false,
      errors: expect.objectContaining({ retryDelaySeconds: expect.any(String) }),
    }));
  });

  it("validates only the selected timeout override", () => {
    expect(validateDeliveryPolicyDraft(
      { timeoutSeconds: "12", retryDelaySeconds: [""] },
      { timeout: true, retryDelays: false },
    )).toEqual({
      valid: true,
      value: { timeout_seconds: 12, retry_delays_seconds: null },
    });
  });

  it("validates only the selected retry schedule override", () => {
    expect(validateDeliveryPolicyDraft(
      { timeoutSeconds: "", retryDelaySeconds: ["5", "60"] },
      { timeout: false, retryDelays: true },
    )).toEqual({
      valid: true,
      value: { timeout_seconds: null, retry_delays_seconds: [5, 60] },
    });
  });
});

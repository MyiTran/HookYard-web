/* eslint-disable @typescript-eslint/no-require-imports */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../lib/projectApi", () => ({
  getProjectDeliveryPolicy: jest.fn(),
  updateProjectDeliveryPolicy: jest.fn(),
}));

const { getProjectDeliveryPolicy, updateProjectDeliveryPolicy } = require("../lib/projectApi") as {
  getProjectDeliveryPolicy: jest.Mock<() => Promise<unknown>>;
  updateProjectDeliveryPolicy: jest.Mock<() => Promise<unknown>>;
};
const { useProjectDeliveryPolicy } = require("./useProjectDeliveryPolicy") as typeof import("./useProjectDeliveryPolicy");

const policy = {
  project_id: "project_1",
  plan: "pro" as const,
  mode: "default" as const,
  timeout_seconds: 10,
  retry_delays_seconds: [5, 60, 300],
  max_attempts: 4,
  jitter_percent: 10,
  lease_seconds: 60,
  max_active_deliveries_per_endpoint: 5,
  can_customize: true,
};

describe("useProjectDeliveryPolicy", () => {
  beforeEach(() => {
    getProjectDeliveryPolicy.mockResolvedValue({ ok: true, data: policy });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("loads the effective default policy for the active Project", async () => {
    const { result } = renderHook(() => useProjectDeliveryPolicy("project_1"));

    await waitFor(() => expect(result.current.policy).toEqual(policy));
    expect(result.current.loading).toBe(false);
  });

  it("keeps the saved policy returned by the API and can reload it", async () => {
    const customPolicy = { ...policy, mode: "custom" as const, timeout_seconds: 12 };
    updateProjectDeliveryPolicy.mockResolvedValue({ ok: true, data: customPolicy });
    const { result } = renderHook(() => useProjectDeliveryPolicy("project_1"));

    await waitFor(() => expect(result.current.policy).toEqual(policy));
    await act(async () => {
      await result.current.save({ timeout_seconds: 12, retry_delays_seconds: [5, 60, 300] });
    });
    expect(result.current.policy).toEqual(customPolicy);

    getProjectDeliveryPolicy.mockResolvedValue({ ok: true, data: customPolicy });
    await act(async () => {
      await result.current.reload();
    });
    expect(result.current.policy).toEqual(customPolicy);
  });
});

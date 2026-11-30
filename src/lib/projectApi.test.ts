/* eslint-disable @typescript-eslint/no-require-imports */
import { afterEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../config", () => ({ API_URL: "http://api.example.test/api/v1" }));

const { getProjectDeliveryPolicy, updateProjectDeliveryPolicy } = require("./projectApi") as typeof import("./projectApi");

const policy = {
  project_id: "project_1",
  plan: "pro" as const,
  mode: "custom" as const,
  timeout_seconds: 10,
  retry_delays_seconds: [5, 60, 300],
  max_attempts: 4,
  jitter_percent: 10,
  lease_seconds: 60,
  max_active_deliveries_per_endpoint: 5,
  can_customize: true,
};

describe("project delivery policy API", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it("loads and unwraps the Project delivery policy response", async () => {
    localStorage.setItem("token", "Bearer test-token");
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: policy }),
    } as unknown as Response);
    Object.assign(global, { fetch: fetchMock });

    await expect(getProjectDeliveryPolicy("project_1")).resolves.toEqual({ ok: true, data: policy });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.example.test/api/v1/projects/project_1/delivery_policy",
      expect.objectContaining({ method: "GET", headers: expect.objectContaining({ Authorization: "Bearer test-token" }) }),
    );
  });

  it("sends null overrides when resetting the Project delivery policy", async () => {
    const defaultPolicy = { ...policy, mode: "default" as const, timeout_seconds: 15, retry_delays_seconds: [60] };
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: defaultPolicy }),
    } as unknown as Response);
    Object.assign(global, { fetch: fetchMock });

    await expect(updateProjectDeliveryPolicy("project_1", { timeout_seconds: null, retry_delays_seconds: null })).resolves.toEqual({
      ok: true,
      data: defaultPolicy,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.example.test/api/v1/projects/project_1/delivery_policy",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ delivery_policy: { timeout_seconds: null, retry_delays_seconds: null } }),
      }),
    );
  });
});

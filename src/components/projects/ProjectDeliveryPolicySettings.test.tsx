/* eslint-disable @typescript-eslint/no-require-imports */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { DeliveryPolicy } from "../../types/deliveryPolicy";
import type { DeliveryPolicyUpdate } from "../../types/deliveryPolicy";
import type { ApiResult } from "../../lib/apiRequest";

jest.mock("../../hooks/useProjectDeliveryPolicy", () => ({ useProjectDeliveryPolicy: jest.fn() }));
jest.mock("../ui/toastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const { useProjectDeliveryPolicy } = require("../../hooks/useProjectDeliveryPolicy") as {
  useProjectDeliveryPolicy: jest.Mock<(projectId: string) => unknown>;
};
const { default: ProjectDeliveryPolicySettings } = require("./ProjectDeliveryPolicySettings") as typeof import("./ProjectDeliveryPolicySettings");

const defaultPolicy: DeliveryPolicy = {
  project_id: "project_1",
  plan: "pro",
  mode: "default",
  timeout_seconds: 10,
  retry_delays_seconds: [5, 60, 300],
  max_attempts: 4,
  jitter_percent: 10,
  lease_seconds: 60,
  max_active_deliveries_per_endpoint: 5,
  can_customize: true,
};

type SaveDeliveryPolicy = (update: DeliveryPolicyUpdate) => Promise<ApiResult<DeliveryPolicy>>;

function renderSettings(policy = defaultPolicy, save = jest.fn<SaveDeliveryPolicy>()) {
  useProjectDeliveryPolicy.mockReturnValue({ policy, loading: false, saving: false, error: "", save, reload: jest.fn() });
  return { save, ...render(<ProjectDeliveryPolicySettings projectId="project_1" />) };
}

describe("ProjectDeliveryPolicySettings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders an API-loaded default policy and its retry timeline", () => {
    renderSettings();

    expect(screen.getByText("Default policy")).not.toBeNull();
    expect(screen.getByDisplayValue("10")).not.toBeNull();
    expect(screen.getByText("Attempt 2: after 5 seconds")).not.toBeNull();
    expect(screen.getByText("Attempt 3: after 1 minute")).not.toBeNull();
  });

  it("renders an API-loaded custom Pro policy", () => {
    renderSettings({ ...defaultPolicy, mode: "custom", timeout_seconds: 12, retry_delays_seconds: [10, 120] });

    expect(screen.getByText("Custom policy")).not.toBeNull();
    expect(screen.getByDisplayValue("12")).not.toBeNull();
    expect(screen.getByText("Attempt 2: after 10 seconds")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Reset to default" })).not.toBeNull();
  });

  it("allows a Pro Project to edit and save a custom policy", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: { ...defaultPolicy, mode: "custom" } });
    renderSettings(defaultPolicy, save);

    await user.click(screen.getByLabelText("Override HTTP timeout"));
    const timeout = screen.getByLabelText("HTTP timeout in seconds");
    await user.clear(timeout);
    await user.type(timeout, "12");
    await user.click(screen.getByRole("button", { name: "Save custom policy" }));

    expect(save).toHaveBeenCalledWith({ timeout_seconds: 12, retry_delays_seconds: null });
  });

  it("saves a retry-only custom policy with a null timeout override", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: { ...defaultPolicy, mode: "custom" } });
    renderSettings(defaultPolicy, save);

    await user.click(screen.getByLabelText("Override retry schedule"));
    const firstDelay = screen.getAllByLabelText("Retry delay in seconds")[0];
    await user.clear(firstDelay);
    await user.type(firstDelay, "10");
    await user.click(screen.getByRole("button", { name: "Save custom policy" }));

    expect(save).toHaveBeenCalledWith({ timeout_seconds: null, retry_delays_seconds: [10, 60, 300] });
  });

  it("saves both selected custom policy overrides", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: { ...defaultPolicy, mode: "custom" } });
    renderSettings(defaultPolicy, save);

    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.click(screen.getByLabelText("Override retry schedule"));
    await user.clear(screen.getByLabelText("HTTP timeout in seconds"));
    await user.type(screen.getByLabelText("HTTP timeout in seconds"), "15");
    await user.click(screen.getByRole("button", { name: "Save custom policy" }));

    expect(save).toHaveBeenCalledWith({ timeout_seconds: 15, retry_delays_seconds: [5, 60, 300] });
  });

  it("resets both overrides after confirmation", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: defaultPolicy });
    renderSettings({ ...defaultPolicy, mode: "custom" }, save);

    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    await user.click(screen.getByRole("button", { name: "Reset policy" }));

    expect(save).toHaveBeenCalledWith({ timeout_seconds: null, retry_delays_seconds: null });
  });

  it("blocks invalid timeout and retry delay values before saving", async () => {
    const user = userEvent.setup();
    const { save } = renderSettings();

    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.click(screen.getByLabelText("Override retry schedule"));
    const timeout = screen.getByLabelText("HTTP timeout in seconds");
    await user.clear(timeout);
    await user.type(timeout, "1.5");
    const firstDelay = screen.getAllByLabelText("Retry delay in seconds")[0];
    await user.clear(firstDelay);
    await user.type(firstDelay, "0");
    await user.click(screen.getByRole("button", { name: "Save custom policy" }));

    expect(screen.getByText("HTTP timeout must be a whole number from 1 to 30 seconds.")).not.toBeNull();
    expect(screen.getByText("Add from 1 to 7 positive whole-number retry delays.")).not.toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps Free Projects read-only and explains the Pro requirement", () => {
    const { save } = renderSettings({ ...defaultPolicy, plan: "free", can_customize: false });

    expect(screen.getByText("Custom retry schedules and HTTP timeouts require Pro.")).not.toBeNull();
    expect((screen.getByLabelText("HTTP timeout in seconds") as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Save custom policy" })).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it("shows a backend validation error without showing success", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: false, error: "Retry delays must be increasing.", status: 422 });
    renderSettings(defaultPolicy, save);

    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.click(screen.getByRole("button", { name: "Save custom policy" }));

    expect(await screen.findByText("Retry delays must be increasing.")).not.toBeNull();
  });
});

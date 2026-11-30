/* eslint-disable @typescript-eslint/no-require-imports */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { ApiResult } from "../../lib/apiRequest";
import type { DeliveryPolicy, DeliveryPolicyUpdate } from "../../types/deliveryPolicy";

jest.mock("../../hooks/useProjectDeliveryPolicy", () => ({ useProjectDeliveryPolicy: jest.fn() }));
jest.mock("../ui/toastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const { useProjectDeliveryPolicy } = require("../../hooks/useProjectDeliveryPolicy") as { useProjectDeliveryPolicy: jest.Mock<(projectId: string) => unknown> };
const { default: ProjectDeliveryPolicySettings } = require("./ProjectDeliveryPolicySettings") as typeof import("./ProjectDeliveryPolicySettings");

const defaultPolicy: DeliveryPolicy = {
  project_id: "project_1", plan: "pro", mode: "default", timeout_seconds: 15, retry_delays_seconds: [5, 300, 1800, 7200], max_attempts: 5, jitter_percent: 10, lease_seconds: 60, max_active_deliveries_per_endpoint: 5, can_customize: true,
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

  it("shows a compact default policy summary before customization", () => {
    renderSettings();
    expect(screen.getByText("Default policy")).not.toBeNull();
    expect(screen.getByText("Applies to every Endpoint in this Project")).not.toBeNull();
    expect(screen.getByText("Timeout: 15 seconds · 5 attempts")).not.toBeNull();
    expect(screen.getByText("Retry: 5s → 5m → 30m → 2h")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Customize" })).not.toBeNull();
    expect(screen.queryByLabelText("HTTP timeout")).toBeNull();
  });

  it("shows a compact custom summary with edit and reset actions", () => {
    renderSettings({ ...defaultPolicy, mode: "custom", timeout_seconds: 12 });
    expect(screen.getByText("Custom policy")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Edit" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Reset to default" })).not.toBeNull();
  });

  it("disables Save changes when an existing custom policy has not changed", async () => {
    const user = userEvent.setup();
    renderSettings({ ...defaultPolicy, mode: "custom" });

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect((screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("expands the Pro editor only after Customize", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("button", { name: "Customize" }));
    expect(screen.getByLabelText("Override HTTP timeout")).not.toBeNull();
    expect(screen.getByLabelText("Override retry schedule")).not.toBeNull();
    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.click(screen.getByLabelText("Override retry schedule"));
    expect(screen.getByText("How long HookYard waits for the receiver before treating the attempt as timed out.")).not.toBeNull();
    expect(screen.getByText("Adds another retry time after the previous failed attempt.")).not.toBeNull();
  });

  it("saves a timeout-only override", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: { ...defaultPolicy, mode: "custom", timeout_seconds: 12 } });
    renderSettings(defaultPolicy, save);
    await user.click(screen.getByRole("button", { name: "Customize" }));
    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.clear(screen.getByLabelText("HTTP timeout"));
    await user.type(screen.getByLabelText("HTTP timeout"), "12");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(save).toHaveBeenCalledWith({ timeout_seconds: 12, retry_delays_seconds: null });
  });

  it("saves a retry-only override using readable units", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: { ...defaultPolicy, mode: "custom" } });
    renderSettings(defaultPolicy, save);
    await user.click(screen.getByRole("button", { name: "Customize" }));
    await user.click(screen.getByLabelText("Override retry schedule"));
    await user.clear(screen.getAllByLabelText("Retry delay")[0]);
    await user.type(screen.getAllByLabelText("Retry delay")[0], "10");
    await user.selectOptions(screen.getAllByLabelText("Retry delay unit")[1], "hours");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(save).toHaveBeenCalledWith({ timeout_seconds: null, retry_delays_seconds: [10, 18000, 1800, 7200] });
  });

  it("adds, removes, and caps retry delay rows at seven", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("button", { name: "Customize" }));
    await user.click(screen.getByLabelText("Override retry schedule"));
    await user.click(screen.getByRole("button", { name: "+ Add retry delay" }));
    expect(screen.getAllByLabelText("Retry delay")).toHaveLength(5);
    await user.click(screen.getAllByRole("button", { name: "Remove retry" })[4]);
    expect(screen.getAllByLabelText("Retry delay")).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: "+ Add retry delay" }));
    await user.click(screen.getByRole("button", { name: "+ Add retry delay" }));
    await user.click(screen.getByRole("button", { name: "+ Add retry delay" }));
    expect(screen.getAllByLabelText("Retry delay")).toHaveLength(7);
    expect((screen.getByRole("button", { name: "+ Add retry delay" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("cancels edits and restores the compact summary", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("button", { name: "Customize" }));
    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.clear(screen.getByLabelText("HTTP timeout"));
    await user.type(screen.getByLabelText("HTTP timeout"), "12");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Timeout: 15 seconds · 5 attempts")).not.toBeNull();
    expect(screen.queryByLabelText("HTTP timeout")).toBeNull();
  });

  it("confirms reset and sends both null overrides", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: true, data: defaultPolicy });
    renderSettings({ ...defaultPolicy, mode: "custom" }, save);
    await user.click(screen.getByRole("button", { name: "Reset to default" }));
    await user.click(screen.getByRole("button", { name: "Reset policy" }));
    expect(save).toHaveBeenCalledWith({ timeout_seconds: null, retry_delays_seconds: null });
  });

  it("keeps Free Projects read-only without a customization action", () => {
    const { save } = renderSettings({ ...defaultPolicy, plan: "free", can_customize: false });
    expect(screen.getByText("Custom delivery policy is available on Pro.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Customize" })).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it("renders a backend validation error", async () => {
    const user = userEvent.setup();
    const save = jest.fn<SaveDeliveryPolicy>().mockResolvedValue({ ok: false, error: "Retry delays must be increasing.", status: 422 });
    renderSettings(defaultPolicy, save);
    await user.click(screen.getByRole("button", { name: "Customize" }));
    await user.click(screen.getByLabelText("Override HTTP timeout"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Retry delays must be increasing.")).not.toBeNull();
  });
});

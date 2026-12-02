/* eslint-disable @typescript-eslint/no-require-imports */
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

jest.mock("../../../lib/adminApi", () => ({ getAdminAccountProjectEndpoint: jest.fn(), getAdminEndpoint: jest.fn() }));
jest.mock("../../../components/layout/AppLayout", () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom") as typeof import("react-router-dom");

  return {
    ...actual,
    useOutletContext: () => ({ id: "admin_1", first_name: "Admin", last_name: "User", name: "Admin User", email: "admin@example.com", role: "admin" }),
    useParams: () => ({ accountId: "account_1", projectId: "project_1", endpointId: "endpoint_1" }),
    useNavigate: () => jest.fn(),
  };
});

const { getAdminAccountProjectEndpoint } = require("../../../lib/adminApi") as {
  getAdminAccountProjectEndpoint: jest.Mock<() => Promise<unknown>>;
};
const { default: AdminEndpointDetailPage } = require("./AdminEndpointDetailPage") as typeof import("./AdminEndpointDetailPage");

describe("AdminEndpointDetailPage", () => {
  it("renders endpoint data when optional delivery summary is absent", async () => {
    getAdminAccountProjectEndpoint.mockResolvedValue({
      ok: true,
      data: {
        id: "endpoint_1", name: "Orders", url: "https://receiver.example.test/hooks", active: true, paused: false,
        archived_at: null, event_types: ["order.created"], circuit_state: "enabled", circuit_opened_at: null,
        queued_message_count: 0, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
        project: { id: "project_1", name: "Store" }, account: { id: "account_1", email: "owner@example.com", plan: "pro" },
      },
    });

    render(<MemoryRouter><AdminEndpointDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Orders" })).not.toBeNull());
    expect(screen.getByText("Delivery activity", { exact: true })).not.toBeNull();
    expect(screen.getByText("No deliveries yet", { exact: true })).not.toBeNull();
    expect(screen.getByRole("link", { name: "View deliveries" }).getAttribute("href")).toBe(
      "/admin/accounts/account_1/projects/project_1/endpoints/endpoint_1/deliveries",
    );
  });

  it("normalizes null summary and missing event types", async () => {
    getAdminAccountProjectEndpoint.mockResolvedValue({
      ok: true,
      data: {
        id: "endpoint_1", name: "Orders", url: "https://receiver.example.test/hooks?token=hidden", active: true, paused: false,
        archived_at: null, circuit_state: "enabled", circuit_opened_at: null, queued_message_count: 0,
        created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", project: { id: "project_1", name: "Store" },
        account: null, delivery_summary: null,
      },
    });

    render(<MemoryRouter><AdminEndpointDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText("No event types configured", { exact: true })).not.toBeNull());
    expect(screen.getByText("No deliveries yet", { exact: true })).not.toBeNull();
    expect(screen.queryByText(/token=hidden/)).toBeNull();
  });

  it("renders the not-found state", async () => {
    getAdminAccountProjectEndpoint.mockResolvedValue({ ok: false, status: 404, error: "Not found" });
    render(<MemoryRouter><AdminEndpointDetailPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("Endpoint not found", { exact: true })).not.toBeNull());
  });

  it("renders the access-denied state", async () => {
    getAdminAccountProjectEndpoint.mockResolvedValue({ ok: false, status: 403, error: "Forbidden" });
    render(<MemoryRouter><AdminEndpointDetailPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("Access denied", { exact: true })).not.toBeNull());
  });
});

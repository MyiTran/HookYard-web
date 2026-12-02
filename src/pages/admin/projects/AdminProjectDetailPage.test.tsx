/* eslint-disable @typescript-eslint/no-require-imports */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

jest.mock("../../../lib/adminApi", () => ({ getAdminAccount: jest.fn(), getAdminAccountProject: jest.fn(), getAdminAccountProjectEndpoints: jest.fn(), getAdminEndpoints: jest.fn(), getAdminProject: jest.fn() }));
jest.mock("../../../components/layout/AppLayout", () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom") as typeof import("react-router-dom");
  return { ...actual, useOutletContext: () => ({ id: "admin_1", first_name: "Admin", last_name: "User", name: "Admin", email: "admin@example.com", role: "admin" }), useParams: () => ({ accountId: "account_1", projectId: "project_1" }), useNavigate: () => jest.fn() };
});

const api = require("../../../lib/adminApi") as {
  getAdminAccount: jest.Mock<() => Promise<unknown>>;
  getAdminAccountProject: jest.Mock<() => Promise<unknown>>;
  getAdminAccountProjectEndpoints: jest.Mock<() => Promise<unknown>>;
};
const { default: AdminProjectDetailPage } = require("./AdminProjectDetailPage") as typeof import("./AdminProjectDetailPage");

describe("AdminProjectDetailPage", () => {
  const endpointsResponse = { ok: true, data: { data: [{ id: "endpoint_1", name: "Orders", active: true }], meta: {} } };

  function projectResponse(overrides: Record<string, unknown> = {}) {
    return {
      ok: true,
      data: {
        id: "project_1",
        name: "Store",
        plan: "pro",
        account: { id: "legacy_billing", email: "legacy-billing@example.com", plan: "free" },
        billing_account: { id: "billing_1", email: "billing@example.com", plan: "pro" },
        viewed_account: {
          id: "account_1",
          name: "Avery Owner",
          email: "avery@example.com",
          system_role: "support",
          membership_role: "owner",
        },
        members: [
          { id: "account_1", name: "Avery Owner", email: "avery@example.com", system_role: "support", project_role: "owner" },
          { id: "account_2", name: "Mia Maintainer", email: "mia@example.com", system_role: "admin", project_role: "maintainer" },
        ],
        member_count: 2,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
        ...overrides,
      },
    };
  }

  beforeEach(() => {
    api.getAdminAccount.mockResolvedValue({
      ok: true,
      data: { id: "account_1", name: "Fallback Account", email: "fallback@example.com", system_role: "admin", roles: [], plan: "free" },
    });
    api.getAdminAccountProjectEndpoints.mockResolvedValue(endpointsResponse);
  });

  it("renders zero-valued endpoint metrics when the summary is missing", async () => {
    api.getAdminAccountProject.mockResolvedValue({ ok: true, data: { id: "project_1", name: "Store", plan: "pro", account: null, member_count: 2, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" } });
    api.getAdminAccountProjectEndpoints.mockResolvedValue({ ok: true, data: { data: [], meta: {} } });

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Store" })).not.toBeNull());
    expect(screen.getByText("0 total", { exact: true })).not.toBeNull();
    expect(screen.getByText("This project has no endpoints.", { exact: true })).not.toBeNull();
  });

  it("shows the viewed account separately from billing and preserves each member role", async () => {
    api.getAdminAccountProject.mockResolvedValue(projectResponse());

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText("Viewing account", { exact: true })).not.toBeNull());
    expect(screen.getAllByText("Avery Owner", { exact: true })).toHaveLength(3);
    expect(screen.getAllByText("avery@example.com", { exact: true })).toHaveLength(2);
    expect(screen.getByText("billing@example.com", { exact: true })).not.toBeNull();
    expect(screen.getAllByText("Owner", { exact: true })).toHaveLength(2);
    expect(screen.getByText("Maintainer", { exact: true })).not.toBeNull();
    expect(screen.getAllByText("Support", { exact: true })).toHaveLength(2);
    expect(screen.getAllByText("Admin", { exact: true })).toHaveLength(2);
    expect(screen.queryByText("legacy-billing@example.com", { exact: true })).toBeNull();
  });

  it("uses the account route detail only when a legacy response omits viewed account", async () => {
    api.getAdminAccountProject.mockResolvedValue(projectResponse({ viewed_account: undefined, membership_role: "maintainer", members: undefined }));

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByRole("link", { name: "Fallback Account" })).not.toBeNull());
    expect(screen.getByText("fallback@example.com", { exact: true })).not.toBeNull();
    expect(screen.getByText("Maintainer", { exact: true })).not.toBeNull();
    expect(screen.getByText("No project members", { exact: true })).not.toBeNull();
    expect(screen.getByRole("link", { name: "Fallback Account" }).getAttribute("href")).toBe("/admin/accounts/account_1");
  });

  it("renders missing membership and billing data safely without exposing sign-in metadata", async () => {
    api.getAdminAccountProject.mockResolvedValue(projectResponse({
      viewed_account: { id: "account_1", name: "Avery Owner", email: "avery@example.com", system_role: null, membership_role: null },
      billing_account: null,
      members: [{ id: "account_3", name: "Role Missing", email: "role-missing@example.com", system_role: "support", project_role: null }],
    }));

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getAllByText("No project role", { exact: true })).toHaveLength(2));
    expect(screen.getByText("No billing account", { exact: true })).not.toBeNull();
    expect(screen.getByText("Support", { exact: true })).not.toBeNull();
    expect(screen.queryByText(/sign-in/i)).toBeNull();
  });

  it("keeps account-scoped endpoint navigation intact", async () => {
    api.getAdminAccountProject.mockResolvedValue(projectResponse());

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByRole("link", { name: /Orders/ })).not.toBeNull());
    expect(screen.getByRole("link", { name: /Orders/ }).getAttribute("href")).toBe(
      "/admin/accounts/account_1/projects/project_1/endpoints/endpoint_1",
    );
  });
});

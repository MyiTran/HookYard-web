/* eslint-disable @typescript-eslint/no-require-imports */
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

jest.mock("../../../lib/adminApi", () => ({ getAdminAccount: jest.fn(), changeAdminAccountPlan: jest.fn() }));
jest.mock("../../../components/layout/AppLayout", () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
jest.mock("../../../components/ui/toastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock("../../../components/admin/AdminChangePlanModal", () => ({ __esModule: true, default: () => null }));
jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom") as typeof import("react-router-dom");
  return { ...actual, useOutletContext: () => ({ id: "admin_1", first_name: "Admin", last_name: "User", name: "Admin", email: "admin@example.com", role: "admin" }), useParams: () => ({ accountId: "account_1" }), useNavigate: () => jest.fn() };
});

const { getAdminAccount } = require("../../../lib/adminApi") as { getAdminAccount: jest.Mock<() => Promise<unknown>>; };
const { default: AdminAccountDetailPage } = require("./AdminAccountDetailPage") as typeof import("./AdminAccountDetailPage");

describe("AdminAccountDetailPage", () => {
  it("keeps system and project roles separate without sign-in metadata", async () => {
    getAdminAccount.mockResolvedValue({ ok: true, data: {
      id: "account_1", name: "Support User", email: "support@example.com", first_name: "Support", last_name: "User", plan: "pro", confirmed: true, roles: ["support"], system_role: "support", project_count: 2, created_at: "2026-01-01T00:00:00Z", owned_project_count: 0, owned_projects: [],
      projects: [
        { id: "project_1", name: "Owner Project", plan: "pro", membership_role: "owner", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", account: null },
        { id: "project_2", name: "Maintainer Project", plan: "free", membership_role: "maintainer", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", account: null },
      ],
    } });

    render(<MemoryRouter><AdminAccountDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText("Owner", { exact: true })).not.toBeNull());
    expect(screen.getByText("Maintainer", { exact: true })).not.toBeNull();
    expect(screen.getByText("Support", { exact: true })).not.toBeNull();
    expect(screen.queryByText("Last sign in", { exact: true })).toBeNull();
    expect(screen.queryByText("Sign-in count", { exact: true })).toBeNull();
  });
});

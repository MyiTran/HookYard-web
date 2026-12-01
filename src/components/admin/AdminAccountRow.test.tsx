import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AdminSupportAccount } from "../../types/admin";
import AdminAccountRow, { ADMIN_ACCOUNT_ROW_GRID_COLS } from "./AdminAccountRow";

function buildAccount(overrides: Partial<AdminSupportAccount> = {}): AdminSupportAccount {
  return {
    id: "account_1",
    email: "account@example.com",
    first_name: "Account",
    last_name: "Holder",
    created_at: "2026-01-01T00:00:00Z",
    name: "Account Holder",
    plan: "free",
    confirmed: true,
    roles: [],
    system_role: null,
    project_count: 0,
    ...overrides,
  };
}

function renderRow(account: AdminSupportAccount) {
  return render(
    <MemoryRouter>
      <AdminAccountRow account={account} />
    </MemoryRouter>,
  );
}

function renderLegacyRow(account: AdminSupportAccount & { project_count?: number }) {
  return renderRow(account);
}

describe("AdminAccountRow", () => {
  it("renders Admin for an admin system role", () => {
    renderRow(buildAccount({ system_role: "admin" }));

    expect(screen.getByText("Admin", { exact: true })).not.toBeNull();
  });

  it("renders Support for a support system role", () => {
    renderRow(buildAccount({ system_role: "support" }));

    expect(screen.getByText("Support", { exact: true })).not.toBeNull();
  });

  it("renders no system role for a null system role", () => {
    renderRow(buildAccount({ system_role: null }));

    expect(screen.getByText("No system role", { exact: true })).not.toBeNull();
  });

  it("renders no system role when the system role is missing", () => {
    renderRow(buildAccount({ system_role: undefined }));

    expect(screen.getByText("No system role", { exact: true })).not.toBeNull();
  });

  it("does not infer a system role from a legacy roles response", () => {
    renderRow(buildAccount({ roles: ["admin"], system_role: undefined }));

    expect(screen.getByText("No system role", { exact: true })).not.toBeNull();
    expect(screen.queryByText("Admin", { exact: true })).toBeNull();
  });

  it("does not render project role data from an API response", () => {
    const accountWithProjectRole = {
      ...buildAccount({ system_role: "admin" }),
      project_roles: [{ project_id: "project_1", role: "owner" }],
    };

    renderRow(accountWithProjectRole);

    expect(screen.getByText("Admin", { exact: true })).not.toBeNull();
    expect(screen.queryByText("Owner", { exact: true })).toBeNull();
    expect(screen.queryByText("Maintainer", { exact: true })).toBeNull();
    expect(screen.queryByText("No project role", { exact: true })).toBeNull();
  });

  it("uses independent desktop cells sized for the plan and confirmation badges", () => {
    renderRow(buildAccount({ roles: ["admin"], system_role: "admin", confirmed: true }));

    const planBadge = screen.getByText("Platform administrator", { exact: true });
    const confirmationBadge = screen.getAllByText("Confirmed", { exact: true })[1];

    expect(ADMIN_ACCOUNT_ROW_GRID_COLS).toContain("xl:grid-cols-[minmax(0,1fr)_7rem_10.5rem_7rem_5.5rem]");
    expect(planBadge.parentElement).not.toBe(confirmationBadge.parentElement);
  });

  it("renders the Projects count without sign-in metadata", () => {
    renderLegacyRow({ ...buildAccount(), project_count: 3 });

    expect(screen.getByText("Projects", { exact: true })).not.toBeNull();
    expect(screen.getByText("3", { exact: true })).not.toBeNull();
    expect(screen.queryByText("Sign-ins", { exact: true })).toBeNull();
    expect(screen.queryByText("Last sign in", { exact: true })).toBeNull();
  });

  it("falls back to zero projects for a legacy response", () => {
    renderLegacyRow(buildAccount());

    expect(screen.getByText("0", { exact: true })).not.toBeNull();
  });
});

/* eslint-disable @typescript-eslint/no-require-imports */
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

jest.mock("../../../lib/adminApi", () => ({ getAdminAccount: jest.fn(), getAdminAccountProject: jest.fn(), getAdminAccountProjectEndpoints: jest.fn(), getAdminEndpoints: jest.fn(), getAdminProject: jest.fn() }));
jest.mock("../../../components/layout/AppLayout", () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom") as typeof import("react-router-dom");
  return { ...actual, useOutletContext: () => ({ id: "admin_1", first_name: "Admin", last_name: "User", name: "Admin", email: "admin@example.com", role: "admin" }), useParams: () => ({ accountId: "account_1", projectId: "project_1" }), useNavigate: () => jest.fn() };
});

const api = require("../../../lib/adminApi") as { getAdminAccountProject: jest.Mock<() => Promise<unknown>>; getAdminAccountProjectEndpoints: jest.Mock<() => Promise<unknown>>; };
const { default: AdminProjectDetailPage } = require("./AdminProjectDetailPage") as typeof import("./AdminProjectDetailPage");

describe("AdminProjectDetailPage", () => {
  it("renders zero-valued endpoint metrics when the summary is missing", async () => {
    api.getAdminAccountProject.mockResolvedValue({ ok: true, data: { id: "project_1", name: "Store", plan: "pro", account: null, member_count: 2, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" } });
    api.getAdminAccountProjectEndpoints.mockResolvedValue({ ok: true, data: { data: [], meta: {} } });

    render(<MemoryRouter><AdminProjectDetailPage /></MemoryRouter>);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Store" })).not.toBeNull());
    expect(screen.getByText("0 total", { exact: true })).not.toBeNull();
    expect(screen.getByText("This project has no endpoints.", { exact: true })).not.toBeNull();
  });
});

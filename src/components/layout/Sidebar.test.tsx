/* eslint-disable @typescript-eslint/no-require-imports */
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("../../hooks/accountPlanContext", () => ({ useAccountPlan: () => ({ account: null, loading: false }) }));
jest.mock("../../config", () => ({ API_URL: "http://api.example.test/api/v1" }));

const { default: Sidebar } = require("./Sidebar") as typeof import("./Sidebar");

describe("Sidebar", () => {
  it("shows only Overview and Accounts for an admin", () => {
    render(
      <MemoryRouter>
        <Sidebar user={{ id: "admin_1", first_name: "Admin", last_name: "User", name: "Admin", email: "admin@example.com", role: "admin" }} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /overview/i })).not.toBeNull();
    expect(screen.getByRole("link", { name: /accounts/i })).not.toBeNull();
    expect(screen.queryByRole("link", { name: /projects/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /endpoints/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /deliveries/i })).toBeNull();
  });
});

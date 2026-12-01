/* eslint-disable @typescript-eslint/no-require-imports */
import { afterEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../config", () => ({ API_URL: "http://api.example.test/api/v1" }));

const {
  getAdminAccountProject,
  getAdminAccountProjectEndpointDeliveries,
  getAdminAccountProjectEndpoints,
} = require("./adminApi") as typeof import("./adminApi");

function response(data: unknown) {
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => data } as unknown as Response;
}

describe("account-scoped admin API", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it("loads a Project only within its account context", async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(response({ id: "project_1" }));
    Object.assign(global, { fetch: fetchMock });

    await getAdminAccountProject("account_1", "project_1");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.example.test/api/v1/admin/accounts/account_1/projects/project_1",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("loads paginated endpoints and deliveries within an account Project endpoint context", async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(response({ data: [], meta: { last_page: 1 } }));
    Object.assign(global, { fetch: fetchMock });

    await getAdminAccountProjectEndpoints("account_1", "project_1", { page: 2, perPage: 25 });
    await getAdminAccountProjectEndpointDeliveries("account_1", "project_1", "endpoint_1", {
      page: 3,
      status: "failed",
      failureCategory: "timeout",
      order: "created_asc",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://api.example.test/api/v1/admin/accounts/account_1/projects/project_1/endpoints?page%5Bnumber%5D=2&page%5Bsize%5D=25",
      expect.objectContaining({ method: "GET" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://api.example.test/api/v1/admin/accounts/account_1/projects/project_1/endpoints/endpoint_1/deliveries?page%5Bnumber%5D=3&status=failed&failure_category=timeout&order=created_asc",
      expect.objectContaining({ method: "GET" }),
    );
  });
});

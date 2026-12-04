import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const productServiceMock = vi.hoisted(() => ({
  listProducts: vi.fn(),
  createProduct: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/services/products", () => productServiceMock);

import { GET, POST } from "../../src/app/api/products/route";

describe("products REST authorization and validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "owner-a" } });
  });

  it("rejects anonymous access before calling the service", async () => {
    authMock.api.getSession.mockResolvedValue(null);
    const response = await GET(new Request("http://localhost/api/products"));

    expect(response.status).toBe(401);
    expect(productServiceMock.listProducts).not.toHaveBeenCalled();
  });

  it("validates filters and passes the session owner into list operations", async () => {
    productServiceMock.listProducts.mockResolvedValue({
      data: [],
      pagination: { page: 2, limit: 5, total: 0, totalPages: 0 },
    });
    const response = await GET(
      new Request("http://localhost/api/products?page=2&limit=5&isActive=false")
    );

    expect(response.status).toBe(200);
    expect(productServiceMock.listProducts).toHaveBeenCalledWith(
      "owner-a",
      expect.objectContaining({ page: 2, limit: 5, isActive: false })
    );
  });

  it("rejects invalid pagination and owner-controlled create fields", async () => {
    const invalidQuery = await GET(new Request("http://localhost/api/products?page=0"));
    expect(invalidQuery.status).toBe(400);

    const invalidCreate = await POST(new Request("http://localhost/api/products", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Jacket",
        sku: "JACKET-1",
        price: 99.95,
        ownerId: "other-owner",
      }),
    }));
    expect(invalidCreate.status).toBe(400);
    expect(productServiceMock.createProduct).not.toHaveBeenCalled();
  });
});

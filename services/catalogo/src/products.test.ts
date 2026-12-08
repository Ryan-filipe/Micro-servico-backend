import { generateKeyPair, exportSPKI } from "jose";
import { SignJWT } from "jose";
import pino from "pino";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Product } from "./generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import type { ProductRepository } from "./repositories/product.repository.js";
import { PrismaProductRepository } from "./repositories/product.repository.js";
import { ProductService } from "./services/product.service.js";

const makeProduct = (fields: Partial<Product> = {}): Product => ({
  id: "a040a7f5-1f6b-4c8c-a051-733cb212a53c",
  name: "Test item",
  description: null,
  price: 1200,
  stock: 5,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...fields,
});

class MemoryProductRepository implements ProductRepository {
  products = new Map<string, Product>();

  async listActive(skip: number, take: number): Promise<Product[]> {
    return [...this.products.values()].filter((item) => item.isActive).slice(skip, skip + take);
  }
  async countActive(): Promise<number> {
    return [...this.products.values()].filter((item) => item.isActive).length;
  }
  async findActiveById(id: string): Promise<Product | null> {
    const product = this.products.get(id);
    return product?.isActive ? product : null;
  }
  async create(data: { name: string; description?: string; price: number; stock: number }): Promise<Product> {
    const product = makeProduct({ id: crypto.randomUUID(), ...data });
    this.products.set(product.id, product);
    return product;
  }
  async updateActive(id: string, data: Partial<{ name: string; description: string | null; price: number; stock: number }>): Promise<Product | null> {
    const product = await this.findActiveById(id);
    if (!product) return null;
    Object.assign(product, data, { updatedAt: new Date() });
    return product;
  }
  async deactivate(id: string): Promise<boolean> {
    const product = await this.findActiveById(id);
    if (!product) return false;
    product.isActive = false;
    return true;
  }
  async decrementStock(id: string, quantity: number): Promise<boolean> {
    const product = await this.findActiveById(id);
    if (!product || product.stock < quantity) return false;
    product.stock -= quantity;
    return true;
  }
}

describe("catalog product HTTP API and JWT", () => {
  const memory = new MemoryProductRepository();
  const productService = new ProductService(memory);
  let privateKey: CryptoKey;
  let publicPem: string;
  let wrongPrivateKey: CryptoKey;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    const pair = await generateKeyPair("RS256");
    const wrongPair = await generateKeyPair("RS256");
    privateKey = pair.privateKey;
    wrongPrivateKey = wrongPair.privateKey;
    publicPem = await exportSPKI(pair.publicKey);
    app = createApp({
      serviceName: "catalogo",
      corsOrigin: "http://localhost:3000",
      logger: pino({ level: "silent" }),
      productService,
      jwtPublicKey: publicPem,
    });
    memory.products.set(makeProduct().id, makeProduct());
  });

  const token = (options: { role?: string; issuer?: string; audience?: string; expired?: boolean } = {}, key = privateKey) => {
    const builder = new SignJWT({ role: options.role ?? "admin" })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject("test-user")
      .setIssuer(options.issuer ?? "pedidos")
      .setAudience(options.audience ?? "micro-servico-api")
      .setIssuedAt();
    return builder
      .setExpirationTime(options.expired ? Math.floor(Date.now() / 1000) - 30 : "5m")
      .sign(key);
  };

  it("allows public product reads and admin CRUD", async () => {
    const list = await request(app).get("/products");
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const adminToken = await token();
    const created = await request(app)
      .post("/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "New item", price: 2500, stock: 3 });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("New item");

    const updated = await request(app)
      .patch(`/products/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ stock: 4 });
    expect(updated.status).toBe(200);
    expect(updated.body.stock).toBe(4);

    const removed = await request(app)
      .delete(`/products/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(removed.status).toBe(204);
  });

  it("returns 400 for invalid product input without internal details", async () => {
    const response = await request(app)
      .post("/products")
      .set("Authorization", `Bearer ${await token()}`)
      .send({ name: "", price: -1, stock: -2, privateField: "hidden" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_INPUT");
    expect(response.text).not.toContain("privateField");
  });

  it("rejects absent, expired, incorrectly signed, wrong issuer/audience tokens", async () => {
    const absent = await request(app).post("/products").send({ name: "x", price: 1, stock: 0 });
    const expired = await request(app).post("/products").set("Authorization", `Bearer ${await token({ expired: true })}`);
    const wrongSignature = await request(app).post("/products").set("Authorization", `Bearer ${await token({}, wrongPrivateKey)}`);
    const wrongIssuer = await request(app).post("/products").set("Authorization", `Bearer ${await token({ issuer: "other" })}`);
    const wrongAudience = await request(app).post("/products").set("Authorization", `Bearer ${await token({ audience: "other" })}`);
    for (const response of [absent, expired, wrongSignature, wrongIssuer, wrongAudience]) {
      expect(response.status).toBe(401);
      expect(response.text).not.toContain("stack");
    }
  });

  it("rejects a valid customer token with 403", async () => {
    const response = await request(app)
      .post("/products")
      .set("Authorization", `Bearer ${await token({ role: "customer" })}`)
      .send({ name: "Nope", price: 100, stock: 1 });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("atomic stock decrement concurrency", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  const repository = new PrismaProductRepository(prisma);
  let productId: string;

  beforeAll(async () => {
    const product = await repository.create({
      name: `concurrency-${crypto.randomUUID()}`,
      price: 100,
      stock: 5,
    });
    productId = product.id;
  });

  afterAll(async () => {
    if (productId) await repository.deactivate(productId);
    await prisma.$disconnect();
  });

  it("allows only the available units to be decremented concurrently", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => repository.decrementStock(productId, 1)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    expect((await repository.findActiveById(productId))?.stock).toBe(0);
  });
});

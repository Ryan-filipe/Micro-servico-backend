import { z } from "zod";
import type { Product } from "../generated/prisma/client.js";
import type { ProductRepository } from "../repositories/product.repository.js";

export class ProductServiceError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const productFields = {
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  price: z.number().int().positive(),
  stock: z.number().int().nonnegative(),
};

const createProductSchema = z.object({
  ...productFields,
  description: z.string().trim().max(2000).optional(),
}).strict();
const updateProductSchema = z.object(productFields).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field is required",
);
const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const idSchema = z.string().uuid();

const validate = <T>(schema: z.ZodType<T>, input: unknown): T => {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ProductServiceError(400, "INVALID_INPUT", "Invalid product input");
  }
  return result.data;
};

export class ProductService {
  constructor(private readonly repository: ProductRepository) {}

  async list(query: unknown): Promise<{ items: Product[]; page: number; limit: number; total: number }> {
    const { page, limit } = validate(pageSchema, query);
    const [items, total] = await Promise.all([
      this.repository.listActive((page - 1) * limit, limit),
      this.repository.countActive(),
    ]);
    return { items, page, limit, total };
  }

  async get(idInput: unknown): Promise<Product> {
    const id = validate(idSchema, idInput);
    const product = await this.repository.findActiveById(id);
    if (!product) throw new ProductServiceError(404, "PRODUCT_NOT_FOUND", "Product not found");
    return product;
  }

  create(input: unknown): Promise<Product> {
    return this.repository.create(validate(createProductSchema, input));
  }

  async update(idInput: unknown, input: unknown): Promise<Product> {
    const id = validate(idSchema, idInput);
    const product = await this.repository.updateActive(id, validate(updateProductSchema, input));
    if (!product) throw new ProductServiceError(404, "PRODUCT_NOT_FOUND", "Product not found");
    return product;
  }

  async remove(idInput: unknown): Promise<void> {
    const id = validate(idSchema, idInput);
    if (!(await this.repository.deactivate(id))) {
      throw new ProductServiceError(404, "PRODUCT_NOT_FOUND", "Product not found");
    }
  }

  async decrementStock(idInput: unknown, quantityInput: unknown): Promise<void> {
    const id = validate(idSchema, idInput);
    const quantity = validate(z.number().int().positive(), quantityInput);
    if (!(await this.repository.decrementStock(id, quantity))) {
      throw new ProductServiceError(409, "INSUFFICIENT_STOCK", "Stock is unavailable");
    }
  }
}

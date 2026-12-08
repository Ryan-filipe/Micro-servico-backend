import type { PrismaClient, Product } from "../generated/prisma/client.js";

export interface ProductRepository {
  listActive(skip: number, take: number): Promise<Product[]>;
  countActive(): Promise<number>;
  findActiveById(id: string): Promise<Product | null>;
  create(data: { name: string; description?: string; price: number; stock: number }): Promise<Product>;
  updateActive(id: string, data: Partial<{ name: string; description: string | null; price: number; stock: number }>): Promise<Product | null>;
  deactivate(id: string): Promise<boolean>;
  decrementStock(id: string, quantity: number): Promise<boolean>;
}

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  listActive(skip: number, take: number): Promise<Product[]> {
    return this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
  }

  countActive(): Promise<number> {
    return this.prisma.product.count({ where: { isActive: true } });
  }

  findActiveById(id: string): Promise<Product | null> {
    return this.prisma.product.findFirst({ where: { id, isActive: true } });
  }

  create(data: { name: string; description?: string; price: number; stock: number }): Promise<Product> {
    return this.prisma.product.create({ data });
  }

  async updateActive(
    id: string,
    data: Partial<{ name: string; description: string | null; price: number; stock: number }>,
  ): Promise<Product | null> {
    const result = await this.prisma.product.updateMany({
      where: { id, isActive: true },
      data,
    });
    return result.count === 1 ? this.findActiveById(id) : null;
  }

  async deactivate(id: string): Promise<boolean> {
    const result = await this.prisma.product.updateMany({
      where: { id, isActive: true },
      data: { isActive: false },
    });
    return result.count === 1;
  }

  async decrementStock(id: string, quantity: number): Promise<boolean> {
    const result = await this.prisma.product.updateMany({
      where: { id, isActive: true, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    return result.count === 1;
  }
}

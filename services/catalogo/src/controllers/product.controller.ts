import type { RequestHandler } from "express";
import type { ProductService } from "../services/product.service.js";

export const createProductController = (service: ProductService) => ({
  list: (async (request, response) => {
    response.json(await service.list(request.query));
  }) satisfies RequestHandler,
  get: (async (request, response) => {
    response.json(await service.get(request.params.productId));
  }) satisfies RequestHandler,
  create: (async (request, response) => {
    response.status(201).json(await service.create(request.body));
  }) satisfies RequestHandler,
  update: (async (request, response) => {
    response.json(await service.update(request.params.productId, request.body));
  }) satisfies RequestHandler,
  remove: (async (request, response) => {
    await service.remove(request.params.productId);
    response.status(204).end();
  }) satisfies RequestHandler,
});

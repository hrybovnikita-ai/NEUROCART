import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
});

export const productListSchema = paginationSchema.extend({
  category: z.string().trim().min(1).max(80).optional(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(64),
  description: z.string().trim().max(2000).nullable().optional(),
  category: z.string().trim().min(1).max(80).optional(),
  price: z.coerce.number().finite().min(0).max(9999999999),
  stock: z.coerce.number().int().min(0).max(100000000).optional(),
  imageUrl: z.string().url().max(2048).nullable().optional(),
  isActive: z.boolean().optional(),
}).strict();

export const productUpdateSchema = productCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be provided."
);

export const customerListSchema = paginationSchema;
export const customerCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(320).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  company: z.string().trim().max(160).nullable().optional(),
}).strict();
export const customerUpdateSchema = customerCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be provided."
);

const orderStatuses = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const;
export const orderListSchema = paginationSchema.extend({
  status: z.enum(orderStatuses).optional(),
  customerId: z.string().min(1).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).refine((value) => !value.from || !value.to || value.from <= value.to, {
  path: ["to"],
  message: "The end date must be on or after the start date.",
});

export const orderCreateSchema = z.object({
  customerId: z.string().min(1),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).optional(),
  orderedAt: z.coerce.date().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.coerce.number().int().min(1).max(100000),
  }).strict()).min(1).max(100).superRefine((items, context) => {
    const ids = new Set<string>();
    items.forEach((item, index) => {
      if (ids.has(item.productId)) {
        context.addIssue({
          code: "custom",
          path: [index, "productId"],
          message: "Each product may only appear once.",
        });
      }
      ids.add(item.productId);
    });
  }),
}).strict();

export const orderUpdateSchema = z.object({
  status: z.enum(orderStatuses),
}).strict();

export const datasetListSchema = paginationSchema.extend({
  status: z.enum(["READY", "PROCESSING", "FAILED"]).optional(),
});
export const datasetCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  source: z.string().trim().min(1).max(120).optional(),
  rowCount: z.coerce.number().int().min(0).max(100000000).optional(),
  metadata: z.record(z.string(), z.json()).optional(),
}).strict();
export const datasetUpdateSchema = datasetCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be provided."
);

export const analyticsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).refine((value) => !value.from || !value.to || value.from <= value.to, {
  path: ["to"],
  message: "The end date must be on or after the start date.",
});

export const recommendationQuerySchema = z.object({
  customerId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const visualSearchQuerySchema = z.object({
  topK: z.coerce.number().int().min(1).max(20).default(5),
});

export type PaginationQuery = z.infer<typeof paginationSchema>;

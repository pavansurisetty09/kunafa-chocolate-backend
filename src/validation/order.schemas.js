const { z } = require("zod");
const createOrderSchema = z.object({
  customer: z.object({ name: z.string().optional(), phone: z.string().optional(), email: z.string().email().optional() }).optional(),
  items: z.array(z.object({
    sku: z.string().min(2),
    title: z.string().min(2),
    qty: z.number().int().min(1),
    unitPrice: z.number().min(0),
    weightG: z.number().int().min(1).optional()
  })).min(1),
  pricing: z.object({
    subtotal: z.number().min(0),
    deliveryFee: z.number().min(0).default(0),
    discount: z.number().min(0).default(0),
    total: z.number().min(0)
  }),
  delivery: z.object({
    address: z.record(z.any()),
    slot: z.string().optional(),
    notes: z.string().optional()
  })
});
module.exports = { createOrderSchema };

const { z } = require("zod");
const submitUtrSchema = z.object({
  orderId: z.string().min(5),
  utr: z.string().min(8).max(30),
  payerPhone: z.string().optional(),
  payerName: z.string().optional(),
  amount: z.number().min(0).optional()
});
module.exports = { submitUtrSchema };

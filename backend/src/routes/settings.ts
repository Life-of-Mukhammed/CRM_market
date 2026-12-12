import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getOrCreateSettings } from '../models/Settings';
import { authenticate } from '../middleware/auth';

const settingsSchema = z.object({
  bankCardNumber: z.string().min(1),
  bankCardHolder: z.string().optional(),
  paymentPhone: z.string().min(1),
});

export async function settingsRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate] }, async () => {
    return getOrCreateSettings();
  });

  app.put('/', { preHandler: [authenticate] }, async (request, reply) => {
    const parsed = settingsSchema.partial().safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Нотўғри маълумот' });

    const current = await getOrCreateSettings();
    Object.assign(current, parsed.data);
    await current.save();
    return current;
  });
}

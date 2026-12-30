import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Sale, ISaleItem } from '../models/Sale';
import { authenticate } from '../middleware/auth';
import { generateSaleNumber } from './sales';
import { convertQty, lineTotal, roundQty } from '../utils/units';

export async function orderRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate] }, async (request) => {
    const query = request.query as { status?: string; page?: string; limit?: string };
    const page = parseInt(query.page || '1');
    const limit = Math.min(parseInt(query.limit || '20'), 100);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;

    const [orders, total] = await Promise.all([
      Order.find(where).populate('customer', 'name phone').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.countDocuments(where),
    ]);

    return { orders, total, page, limit };
  });

  app.get('/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const order = await Order.findById(id).populate('customer', 'name phone address');
    if (!order) return reply.status(404).send({ error: 'Буюртма топилмади' });
    return order;
  });

  app.post('/:id/confirm', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const session = await mongoose.startSession();
    try {
      let sale;
      await session.withTransaction(async () => {
        const order = await Order.findById(id).session(session);
        if (!order) throw new Error('Буюртма топилмади');
        if (order.status !== 'PENDING') throw new Error('Буюртма аллақачон кўриб чиқилган');

        const saleItems: ISaleItem[] = [];
        let totalAmount = 0;

        for (const item of order.items) {
          const product = await Product.findById(item.product).session(session);
          if (!product || !product.isActive) {
            throw new Error(`Маҳсулот топилмади: ${item.name}`);
          }
          const quantity = roundQty(convertQty(item.quantity, item.unit, product.unit));
          // PDF ebooks are an unlimited digital good — their `quantity` is
          // just a placeholder so they always show as available, not a real
          // stock count to check or deduct from.
          if (product.format !== 'PDF') {
            if (product.quantity < quantity) {
              throw new Error(`"${product.name}" учун омборда етарли маҳсулот йўқ`);
            }
            product.quantity = roundQty(product.quantity - quantity);
            await product.save({ session });
          }

          const totalPrice = lineTotal(product.salePrice, quantity);
          totalAmount += totalPrice;
          saleItems.push({
            product: product._id,
            name: product.name,
            quantity,
            unit: product.unit,
            unitPrice: product.salePrice,
            discount: 0,
            totalPrice,
          });
        }

        const created = await Sale.create(
          [
            {
              saleNumber: generateSaleNumber(),
              kassir: request.user.userId,
              items: saleItems,
              totalAmount,
              discount: 0,
              finalAmount: totalAmount,
              paymentType: 'ONLINE',
              note: `Онлайн буюртма #${order.id}`,
              sourceOrder: order._id,
            },
          ],
          { session }
        );
        sale = created[0];

        order.status = 'CONFIRMED';
        order.confirmedSale = sale._id;
        order.reviewedBy = request.user.userId as any;
        await order.save({ session });
      });

      return { message: 'Буюртма тасдиқланди', sale };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message || 'Буюртмани тасдиқлаб бўлмади' });
    } finally {
      await session.endSession();
    }
  });

  app.post('/:id/reject', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = z.object({ reason: z.string().optional() }).safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Нотўғри маълумот' });

    const order = await Order.findById(id);
    if (!order) return reply.status(404).send({ error: 'Буюртма топилмади' });
    if (order.status !== 'PENDING') {
      return reply.status(400).send({ error: 'Буюртма аллақачон кўриб чиқилган' });
    }

    order.status = 'REJECTED';
    order.rejectionReason = parsed.data.reason;
    order.reviewedBy = request.user.userId as any;
    await order.save();

    return { message: 'Буюртма рад этилди', order };
  });
}

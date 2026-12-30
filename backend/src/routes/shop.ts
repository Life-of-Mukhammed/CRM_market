import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Product } from '../models/Product';
import { Category } from '../models/Category';
import { Customer } from '../models/Customer';
import { Order, IOrderItem } from '../models/Order';
import { Sale } from '../models/Sale';
import { getOrCreateSettings } from '../models/Settings';
import { convertQty, lineTotal, roundQty } from '../utils/units';
import { authenticateCustomer } from '../middleware/auth';
import { CustomerJWTPayload } from '../types/index';
import { saveDataUrlImage } from '../utils/uploads';

const categoryLookupStage = {
  $lookup: {
    from: 'categories',
    localField: 'category',
    foreignField: '_id',
    as: 'category',
    pipeline: [{ $project: { name: 1, icon: 1 } }],
  },
};

// Public product shape — deliberately excludes costPrice, minAlert, createdBy,
// barcode and the exact stock count, none of which should ever reach the
// public storefront.
function serializePublicProduct(doc: Record<string, any>) {
  return {
    id: doc._id,
    name: doc.name,
    category: doc.category
      ? { id: doc.category._id, name: doc.category.name, icon: doc.category.icon }
      : undefined,
    brand: doc.brand,
    author: doc.author,
    image: doc.image,
    description: doc.description,
    salePrice: doc.salePrice,
    inStock: doc.quantity > 0,
    unit: doc.unit,
    format: doc.format || 'PHYSICAL',
  };
}

// The owner curates which categories are launch-ready for the storefront
// (e.g. books only, for now) via a per-category toggle in the CRM — computed
// once per request and used to scope every public product query so a hidden
// category's products are unreachable even by guessing a direct product id.
async function getVisibleCategoryIds() {
  const categories = await Category.find({ isActive: true, visibleInShop: true }, '_id');
  return categories.map((c) => c._id);
}

const registerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(9),
  password: z.string().min(6),
  address: z.string().optional(),
});

const loginSchema = z.object({
  phone: z.string().min(9),
  password: z.string().min(6),
});

const orderItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().min(0.001),
  // Unit the client's quantity is in — its cart may predate a кг/грамм switch.
  unit: z.string().optional(),
});

const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  customerNote: z.string().optional(),
  deliveryAddress: z.string().optional(),
  paymentProofImage: z.string().min(1),
});

export async function shopRoutes(app: FastifyInstance) {
  // Customer tokens carry a different payload shape than staff JWTPayload
  // (the one baked into the @fastify/jwt module augmentation), so signing
  // them needs an explicit cast at this single call site. Shop customers get
  // a long-lived session (unlike staff's 7d default) so they only ever log
  // in once per device, not every visit.
  function signCustomerToken(payload: CustomerJWTPayload): string {
    return app.jwt.sign(payload as unknown as Parameters<typeof app.jwt.sign>[0], { expiresIn: '365d' });
  }

  // ─── Catalog (public) ──────────────────────────────────────────────────
  app.get('/categories', async () => {
    return Category.find({ isActive: true, visibleInShop: true }).sort({ name: 1 });
  });

  app.get('/products', async (request) => {
    const query = request.query as {
      search?: string;
      category?: string;
      page?: string;
      limit?: string;
    };
    const page = parseInt(query.page || '1');
    const limit = Math.min(parseInt(query.limit || '50'), 200);
    const skip = (page - 1) * limit;

    const visibleIds = await getVisibleCategoryIds();
    const where: Record<string, unknown> = { isActive: true, category: { $in: visibleIds } };
    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      where.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { brand: { $regex: escaped, $options: 'i' } },
        { author: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
      const requested = new mongoose.Types.ObjectId(query.category);
      // Only honor the filter if that category is actually visible — otherwise
      // fall through to the empty/visible-only result rather than leaking it.
      where.category = visibleIds.some((id) => id.equals(requested)) ? requested : { $in: [] };
    }

    const [result] = await Product.aggregate([
      { $match: where },
      { $sort: { name: 1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }, categoryLookupStage, { $unwind: '$category' }],
          totalCount: [{ $count: 'count' }],
        },
      },
    ]);

    const products = (result?.data || []).map(serializePublicProduct);
    const total = result?.totalCount[0]?.count || 0;

    return { products, total, page, limit };
  });

  app.get('/products/top', async () => {
    const visibleIds = await getVisibleCategoryIds();
    const top = await Sale.aggregate([
      { $match: { status: 'COMPLETED' } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', soldQty: { $sum: '$items.quantity' } } },
      { $sort: { soldQty: -1 } },
      { $limit: 20 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      { $match: { 'product.isActive': true, 'product.category': { $in: visibleIds } } },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.category',
          foreignField: '_id',
          as: 'product.category',
          pipeline: [{ $project: { name: 1, icon: 1 } }],
        },
      },
      { $unwind: { path: '$product.category', preserveNullAndEmptyArrays: true } },
    ]);

    return top.map((t) => serializePublicProduct(t.product));
  });

  // Used as a "you might also like" fallback when a search/filter returns
  // nothing, so the customer still sees something browsable instead of a
  // dead end.
  app.get('/products/random', async (request) => {
    const query = request.query as { limit?: string };
    const limit = Math.min(parseInt(query.limit || '10'), 50);
    const visibleIds = await getVisibleCategoryIds();

    const products = await Product.aggregate([
      { $match: { isActive: true, category: { $in: visibleIds } } },
      { $sample: { size: limit } },
      categoryLookupStage,
      { $unwind: '$category' },
    ]);

    return products.map(serializePublicProduct);
  });

  app.get('/products/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!mongoose.Types.ObjectId.isValid(id)) return reply.status(404).send({ error: 'Маҳсулот топилмади' });

    const visibleIds = await getVisibleCategoryIds();
    const [product] = await Product.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id), isActive: true, category: { $in: visibleIds } } },
      categoryLookupStage,
      { $unwind: '$category' },
    ]);
    if (!product) return reply.status(404).send({ error: 'Маҳсулот топилмади' });
    return serializePublicProduct(product);
  });

  // ─── Store settings (public, payment requisites for checkout) ─────────
  app.get('/settings', async () => {
    const settings = await getOrCreateSettings();
    return {
      bankCardNumber: settings.bankCardNumber,
      bankCardHolder: settings.bankCardHolder,
      paymentPhone: settings.paymentPhone,
    };
  });

  // ─── Customer auth ─────────────────────────────────────────────────────
  app.post(
    '/auth/register',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ error: 'Нотўғри маълумот' });
      const data = parsed.data;

      try {
        const customer = await Customer.create({
          name: data.name,
          phone: data.phone,
          password: await bcrypt.hash(data.password, 12),
          address: data.address,
        });

        const token = signCustomerToken({ type: 'customer', customerId: customer.id, name: customer.name });
        return { token, customer };
      } catch (err: unknown) {
        if ((err as { code?: number }).code === 11000) {
          return reply.status(409).send({ error: 'Бу телефон рақами билан рўйхатдан ўтилган' });
        }
        throw err;
      }
    }
  );

  app.post(
    '/auth/login',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ error: 'Телефон ёки парол нотўғри форматда' });
      const body = parsed.data;

      const customer = await Customer.findOne({ phone: body.phone });
      if (!customer || !customer.isActive) {
        return reply.status(401).send({ error: 'Телефон ёки парол нотўғри' });
      }

      const isValid = await bcrypt.compare(body.password, customer.password);
      if (!isValid) return reply.status(401).send({ error: 'Телефон ёки парол нотўғри' });

      const token = signCustomerToken({ type: 'customer', customerId: customer.id, name: customer.name });
      return { token, customer };
    }
  );

  app.get('/auth/me', { preHandler: [authenticateCustomer] }, async (request, reply) => {
    const customer = await Customer.findById(request.customer!.customerId);
    if (!customer) return reply.status(404).send({ error: 'Мижоз топилмади' });
    return customer;
  });

  // ─── Orders (customer, ownership-scoped) ──────────────────────────────
  app.post('/orders', { preHandler: [authenticateCustomer] }, async (request, reply) => {
    const parsed = createOrderSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Нотўғри маълумот' });
    const data = parsed.data;

    const items: IOrderItem[] = [];
    let totalAmount = 0;
    let hasPhysical = false;

    for (const item of data.items) {
      const product = await Product.findById(item.productId);
      if (!product || !product.isActive) {
        return reply.status(400).send({ error: `Маҳсулот топилмади: ${item.productId}` });
      }
      const quantity = roundQty(convertQty(item.quantity, item.unit, product.unit));
      if (product.format !== 'PDF') {
        if (product.quantity < quantity) {
          return reply.status(400).send({ error: `"${product.name}" учун омборда етарли маҳсулот йўқ` });
        }
        hasPhysical = true;
      }

      const totalPrice = lineTotal(product.salePrice, quantity);
      totalAmount += totalPrice;
      items.push({
        product: product._id,
        name: product.name,
        quantity,
        unit: product.unit,
        unitPrice: product.salePrice,
        totalPrice,
        format: product.format,
      });
    }

    if (hasPhysical && !data.deliveryAddress) {
      return reply.status(400).send({ error: 'Етказиб бериш манзили киритилиши шарт' });
    }

    let paymentProofImage: string;
    try {
      paymentProofImage = await saveDataUrlImage(data.paymentProofImage);
    } catch (err: unknown) {
      return reply.status(400).send({ error: (err as Error).message || 'Чек расмини сақлаб бўлмади' });
    }

    const order = await Order.create({
      customer: request.customer!.customerId,
      items,
      totalAmount,
      customerNote: data.customerNote,
      deliveryAddress: data.deliveryAddress,
      paymentProofImage,
    });

    return order;
  });

  app.get('/orders', { preHandler: [authenticateCustomer] }, async (request) => {
    const query = request.query as { page?: string; limit?: string };
    const page = parseInt(query.page || '1');
    const limit = Math.min(parseInt(query.limit || '20'), 100);
    const skip = (page - 1) * limit;

    const where = { customer: request.customer!.customerId };
    const [orders, total] = await Promise.all([
      Order.find(where).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.countDocuments(where),
    ]);

    return { orders, total, page, limit };
  });

  app.get('/orders/:id', { preHandler: [authenticateCustomer] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const order = await Order.findOne({ _id: id, customer: request.customer!.customerId });
    if (!order) return reply.status(404).send({ error: 'Буюртма топилмади' });
    return order;
  });

  // PDF download only unlocks once staff has visually confirmed the payment
  // proof and only for the item(s) actually paid for in this order.
  app.get(
    '/orders/:id/download/:productId',
    { preHandler: [authenticateCustomer] },
    async (request, reply) => {
      const { id, productId } = request.params as { id: string; productId: string };
      const order = await Order.findOne({ _id: id, customer: request.customer!.customerId });
      if (!order || order.status !== 'CONFIRMED') {
        return reply.status(404).send({ error: 'Файл топилмади' });
      }

      const item = order.items.find((i) => i.product.toString() === productId && i.format === 'PDF');
      if (!item) return reply.status(404).send({ error: 'Файл топилмади' });

      const product = await Product.findById(productId);
      if (!product?.pdfFile) return reply.status(404).send({ error: 'Файл топилмади' });

      return { url: product.pdfFile };
    }
  );
}

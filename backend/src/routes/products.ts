import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Product } from '../models/Product';
import { Sale } from '../models/Sale';
import { Order } from '../models/Order';
import { authenticate } from '../middleware/auth';
import { saveDataUrlImage, savePdfFile } from '../utils/uploads';

const categoryLookupStage = {
  $lookup: {
    from: 'categories',
    localField: 'category',
    foreignField: '_id',
    as: 'category',
    pipeline: [{ $project: { name: 1, icon: 1 } }],
  },
};

// Mirrors the shape Product's toJSON transform + populate('category', 'name icon')
// used to produce, but for raw aggregation output (which skips Mongoose's
// document transforms since it returns plain objects).
function serializeProduct(doc: Record<string, any>) {
  const { _id, __v, category, ...rest } = doc;
  return {
    ...rest,
    id: _id,
    category: category ? { id: category._id, name: category.name, icon: category.icon } : undefined,
  };
}

const productSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  brand: z.string().optional(),
  author: z.string().optional(),
  barcode: z.string().optional(),
  image: z.string().optional(),
  description: z.string().optional(),
  costPrice: z.number().min(0),
  salePrice: z.number().min(0),
  quantity: z.number().min(0).optional(),
  minAlert: z.number().min(0).optional(),
  unit: z.string().default('дона'),
  format: z.enum(['PHYSICAL', 'PDF']).optional(),
  pdfFile: z.string().optional(),
});

export async function productRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate] }, async (request) => {
    const query = request.query as {
      search?: string;
      category?: string;
      page?: string;
      limit?: string;
    };
    const page = parseInt(query.page || '1');
    const limit = Math.min(parseInt(query.limit || '50'), 200);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { isActive: true };
    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      where.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { barcode: { $regex: escaped, $options: 'i' } },
      ];
    }
    // Aggregation's $match does its own BSON matching and, unlike Mongoose's
    // query casting, won't coerce a string into the ObjectId the `category`
    // field is actually stored as — so this must be cast explicitly or the
    // filter silently matches nothing.
    if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
      where.category = new mongoose.Types.ObjectId(query.category);
    }

    // A single aggregation (data page + total count + category lookup) instead
    // of three separate round trips to the DB — on a remote cluster each round
    // trip costs hundreds of ms, so this is the difference between one network
    // hop and three for every product list/search request.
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

    const products = (result?.data || []).map(serializeProduct);
    const total = result?.totalCount[0]?.count || 0;

    return { products, total, page, limit };
  });

  app.post('/upload-image', { preHandler: [authenticate] }, async (request, reply) => {
    const { image } = request.body as { image?: string };
    if (!image) return reply.status(400).send({ error: 'Расм керак' });

    try {
      const url = await saveDataUrlImage(image);
      return { url };
    } catch (err: unknown) {
      return reply.status(400).send({ error: (err as Error).message || 'Расмни сақлаб бўлмади' });
    }
  });

  app.post('/upload-pdf', { preHandler: [authenticate] }, async (request, reply) => {
    const { file } = request.body as { file?: string };
    if (!file) return reply.status(400).send({ error: 'Файл керак' });

    try {
      const url = await savePdfFile(file);
      return { url };
    } catch (err: unknown) {
      return reply.status(400).send({ error: (err as Error).message || 'Файлни сақлаб бўлмади' });
    }
  });

  app.get('/image-search', { preHandler: [authenticate] }, async (request, reply) => {
    const { q } = request.query as { q?: string };
    const query = q?.trim();
    if (!query) return reply.status(400).send({ error: 'Қидирув сўзи керак' });

    const url = new URL('https://api.openverse.org/v1/images/');
    url.searchParams.set('q', query);
    url.searchParams.set('page_size', '8');
    url.searchParams.set('mature', 'false');

    const searchRes = await fetch(url, { headers: { 'User-Agent': 'AYFA-market-app' } });
    if (!searchRes.ok) {
      const detail = await searchRes.text().catch(() => '');
      request.log.error({ detail }, 'Openverse image search failed');
      return reply.status(502).send({ error: 'Расм қидиришда хатолик юз берди' });
    }

    const data = (await searchRes.json()) as {
      results?: { url: string; thumbnail: string }[];
    };
    const images = (data.results || []).map((item) => ({
      url: item.url,
      thumbnail: item.thumbnail || item.url,
    }));
    return { images };
  });

  app.get('/barcode/:barcode', { preHandler: [authenticate] }, async (request, reply) => {
    const { barcode } = request.params as { barcode: string };
    const code = barcode.trim();

    // EAN-13 codes are just a UPC-A code with a leading 0. Different
    // cameras/decoders (native BarcodeDetector vs the ZXing JS fallback used
    // on iOS Safari) aren't consistent about which form they report for the
    // same physical barcode, so a product saved under one form must still
    // resolve when scanned as the other.
    const candidates = new Set([code]);
    if (/^0\d{12}$/.test(code)) candidates.add(code.slice(1));
    if (/^\d{12}$/.test(code)) candidates.add(`0${code}`);

    const [product] = await Product.aggregate([
      { $match: { barcode: { $in: Array.from(candidates) }, isActive: true } },
      { $limit: 1 },
      categoryLookupStage,
      { $unwind: '$category' },
    ]);
    if (!product) return reply.status(404).send({ error: 'Бундай штрих-кодли товар мавжуд эмас' });
    return serializeProduct(product);
  });

  app.get('/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!mongoose.Types.ObjectId.isValid(id)) return reply.status(404).send({ error: 'Маҳсулот топилмади' });

    const [product] = await Product.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id) } },
      categoryLookupStage,
      { $unwind: '$category' },
    ]);
    if (!product) return reply.status(404).send({ error: 'Маҳсулот топилмади' });
    return serializeProduct(product);
  });

  app.post('/', { preHandler: [authenticate] }, async (request, reply) => {
    const parsed = productSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: "Нотўғри маълумот" });

    try {
      const product = await Product.create({
        ...parsed.data,
        createdBy: request.user.userId,
      });
      await product.populate('category', 'name icon');
      return product;
    } catch (err: unknown) {
      if ((err as { code?: number }).code === 11000) {
        return reply.status(409).send({ error: 'Бу штрих-код аллақачон мавжуд' });
      }
      throw err;
    }
  });

  app.put('/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = productSchema.partial().safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: "Нотўғри маълумот" });

    // Older sales/orders were saved without a unit. Before a product's unit
    // changes, stamp them with the one they were made in, so reports and
    // pending orders keep reading "2" as 2 кг and not 2 грамм.
    if (parsed.data.unit) {
      const current = await Product.findById(id, 'unit');
      if (current && current.unit !== parsed.data.unit) {
        const stamp = { $set: { 'items.$[item].unit': current.unit } };
        const arrayFilters = [{ 'item.product': current._id, 'item.unit': { $exists: false } }];
        await Promise.all([
          Sale.updateMany({ 'items.product': current._id }, stamp, { arrayFilters }),
          Order.updateMany({ 'items.product': current._id }, stamp, { arrayFilters }),
        ]);
      }
    }

    const product = await Product.findByIdAndUpdate(id, parsed.data, { new: true }).populate(
      'category',
      'name icon'
    );
    if (!product) return reply.status(404).send({ error: 'Маҳсулот топилмади' });
    return product;
  });

  app.delete('/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const product = await Product.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!product) return reply.status(404).send({ error: 'Маҳсулот топилмади' });
    return { message: "Маҳсулот ўчирилди" };
  });
}

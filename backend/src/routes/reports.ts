import { FastifyInstance } from 'fastify';
import { Sale } from '../models/Sale';
import { Product } from '../models/Product';
import { Expense } from '../models/Expense';
import { ISaleItem } from '../models/Sale';
import { authenticate } from '../middleware/auth';
import { convertQty, roundQty } from '../utils/units';

export async function reportsRoutes(app: FastifyInstance) {
  app.get('/dashboard', { preHandler: [authenticate] }, async (request) => {
    const query = request.query as { period?: string; startDate?: string; endDate?: string };
    const period = query.period || 'month';

    const now = new Date();
    const startDate = new Date();
    let endDate = now;

    if (query.startDate) {
      startDate.setTime(new Date(query.startDate).getTime());
      startDate.setHours(0, 0, 0, 0);
      endDate = query.endDate ? new Date(query.endDate) : now;
      endDate.setHours(23, 59, 59, 999);
    } else if (period === 'today') {
      startDate.setHours(0, 0, 0, 0);
    } else if (period === 'week') {
      startDate.setDate(now.getDate() - 7);
    } else if (period === 'month') {
      startDate.setDate(1);
      startDate.setHours(0, 0, 0, 0);
    } else if (period === 'year') {
      startDate.setMonth(0, 1);
      startDate.setHours(0, 0, 0, 0);
    }

    const [sales, expenses] = await Promise.all([
      Sale.find({ createdAt: { $gte: startDate, $lte: endDate }, status: 'COMPLETED' }).populate('kassir', 'name'),
      Expense.find({ date: { $gte: startDate, $lte: endDate } }),
    ]);

    const productMap = new Map<string, { costPrice: number; unit: string }>();
    const products = await Product.find({}, 'costPrice unit');
    for (const p of products) productMap.set(p.id, { costPrice: p.costPrice, unit: p.unit });

    // costPrice is per the product's current unit, which may have been switched
    // between кг and грамм since the sale.
    const itemQty = (item: ISaleItem) =>
      convertQty(item.quantity, item.unit, productMap.get(item.product.toString())?.unit);
    const itemCost = (item: ISaleItem) =>
      (productMap.get(item.product.toString())?.costPrice || 0) * itemQty(item);

    // Value of everything currently sitting in stock (active, physical products
    // only — PDF ebooks have no real stock count, their `quantity` is just a
    // placeholder so they always show as available, so they'd wildly inflate
    // this otherwise).
    const stockProducts = await Product.find(
      { isActive: true, format: { $ne: 'PDF' } },
      'quantity costPrice salePrice'
    );
    let stockValueCost = 0;
    let stockValueSale = 0;
    for (const p of stockProducts) {
      stockValueCost += p.quantity * p.costPrice;
      stockValueSale += p.quantity * p.salePrice;
    }

    const totalRevenue = sales.reduce((sum, s) => sum + s.finalAmount, 0);
    const totalCost = sales.reduce((sum, sale) => {
      return (
        sum +
        sale.items.reduce((s, item) => s + itemCost(item), 0)
      );
    }, 0);
    const grossProfit = totalRevenue - totalCost;
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;

    // Top products
    const productStats = new Map<string, { name: string; quantity: number; unit?: string; revenue: number; profit: number }>();
    for (const sale of sales) {
      for (const item of sale.items) {
        const key = item.product.toString();
        const existing = productStats.get(key) || {
          name: item.name,
          unit: productMap.get(key)?.unit ?? item.unit,
          quantity: 0,
          revenue: 0,
          profit: 0,
        };
        const cost = itemCost(item);
        existing.quantity = roundQty(existing.quantity + itemQty(item));
        existing.revenue += item.totalPrice;
        existing.profit += item.totalPrice - cost;
        productStats.set(key, existing);
      }
    }
    const topProducts = Array.from(productStats.entries())
      .map(([id, stats]) => ({ id, ...stats }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Sales by cashier
    const kassirStats = new Map<string, { name: string; count: number; revenue: number }>();
    for (const sale of sales) {
      const kassir = sale.kassir as unknown as { id: string; name: string };
      const existing = kassirStats.get(kassir.id) || { name: kassir.name, count: 0, revenue: 0 };
      existing.count += 1;
      existing.revenue += sale.finalAmount;
      kassirStats.set(kassir.id, existing);
    }

    // Daily chart data across the selected range (capped at 366 days)
    const chartData: Record<string, { date: string; revenue: number; profit: number; count: number }> = {};
    const dayCount = Math.min(
      366,
      Math.max(1, Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1)
    );
    for (let i = 0; i < dayCount; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const key = date.toISOString().split('T')[0];
      chartData[key] = { date: key, revenue: 0, profit: 0, count: 0 };
    }
    for (const sale of sales) {
      const key = sale.createdAt.toISOString().split('T')[0];
      if (chartData[key]) {
        const saleCost = sale.items.reduce(
          (s, item) => s + itemCost(item),
          0
        );
        chartData[key].revenue += sale.finalAmount;
        chartData[key].profit += sale.finalAmount - saleCost;
        chartData[key].count += 1;
      }
    }

    // Out-of-stock alerts
    const lowStock = await Product.find({
      isActive: true,
      quantity: { $lte: 0 },
    }).sort({ quantity: 1 });

    return {
      summary: {
        totalRevenue,
        totalCost,
        grossProfit,
        totalExpenses,
        netProfit,
        salesCount: sales.length,
        stockValueCost,
        stockValueSale,
      },
      topProducts,
      kassirStats: Array.from(kassirStats.values()),
      chartData: Object.values(chartData),
      lowStock,
    };
  });
}

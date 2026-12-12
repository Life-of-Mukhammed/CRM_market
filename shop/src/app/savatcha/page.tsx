'use client';
import Link from 'next/link';
import { useCartStore } from '@/lib/cartStore';
import { formatMoney } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';

export default function SavatchaPage() {
  const { items, updateQty, remove } = useCartStore();
  const total = items.reduce((sum, i) => sum + i.product.salePrice * i.quantity, 0);

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <EmptyState emoji="🛒" title="Саватча бўш" subtitle="Маҳсулот қўшиш учун каталогга ўтинг" />
        <div className="text-center">
          <Link href="/katalog" className="btn-primary inline-flex px-6 py-2.5">
            Каталогга ўтиш
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-black text-gray-900 mb-6">Саватча</h1>

      <div className="card divide-y divide-gray-50 mb-6">
        {items.map((item) => (
          <div key={item.product.id} className="p-4 flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 text-sm">{item.product.name}</p>
              <p className="text-xs text-gray-400">{formatMoney(item.product.salePrice)} / {item.product.unit}</p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={() => updateQty(item.product.id, item.quantity - 1)}
                  className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-gray-200 font-bold"
                >
                  −
                </button>
                <span className="w-8 text-center font-bold text-sm">{item.quantity}</span>
                <button
                  onClick={() => updateQty(item.product.id, item.quantity + 1)}
                  className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-gray-200 font-bold"
                >
                  +
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-gray-900 text-sm mb-2">
                {formatMoney(item.product.salePrice * item.quantity)}
              </p>
              <button onClick={() => remove(item.product.id)} className="text-xs text-gray-400 hover:text-red-500">
                Олиб ташлаш
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4 flex items-center justify-between mb-4">
        <span className="text-gray-600">Жами:</span>
        <span className="text-2xl font-black text-gray-900">{formatMoney(total)}</span>
      </div>

      <Link href="/checkout" className="btn-primary w-full py-3 text-base flex items-center justify-center">
        Буюртма бериш
      </Link>
    </div>
  );
}

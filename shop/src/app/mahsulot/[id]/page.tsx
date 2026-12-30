'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { shopProducts } from '@/lib/api';
import { PublicProduct } from '@/types';
import { cn } from '@/lib/utils';
import { formatUnitPrice, isWeightUnit } from '@/lib/units';
import { useCartStore } from '@/lib/cartStore';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const add = useCartStore((s) => s.add);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['shop-product', id],
    queryFn: () => shopProducts.get(id).then((r) => r.data as PublicProduct),
  });

  if (isLoading) {
    return <div className="max-w-4xl mx-auto px-4 py-10 animate-pulse h-64 bg-gray-100 rounded-2xl" />;
  }

  if (isError || !product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-gray-400">
        <p className="text-5xl mb-3">📦</p>
        <p className="font-semibold">Маҳсулот топилмади</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={() => router.back()} className="text-sm text-gray-500 mb-4 hover:text-primary-700">
        ← Орқага
      </button>
      <div className="grid sm:grid-cols-2 gap-8">
        {product.image ? (
          <img src={product.image} alt={product.name} className="w-full h-56 sm:h-80 object-cover rounded-2xl" />
        ) : (
          <div className="w-full h-56 sm:h-80 bg-gray-100 rounded-2xl flex items-center justify-center text-5xl sm:text-6xl">
            {product.category?.icon || '📦'}
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-2">
            {product.category && (
              <span className="badge bg-primary-50 text-primary-700">
                {product.category.icon} {product.category.name}
              </span>
            )}
            {product.format === 'PDF' && (
              <span className="badge bg-blue-100 text-blue-700">📄 Электрон китоб (PDF)</span>
            )}
          </div>
          <h1 className="text-2xl font-black text-gray-900 mb-1">{product.name}</h1>
          <p className="text-gray-400 mb-4">{product.brand || product.author || ''}</p>
          <p className="text-3xl font-black text-primary-700 mb-4">{formatUnitPrice(product.salePrice)}{isWeightUnit(product.unit) && ` / ${product.unit}`}</p>
          {product.description && <p className="text-gray-600 mb-6">{product.description}</p>}

          {!product.inStock && (
            <p className="text-red-600 font-semibold mb-3">Ҳозирда омборда йўқ</p>
          )}

          <button
            onClick={() => {
              if (!product.inStock) {
                toast.error('Бу маҳсулот омборда йўқ');
                return;
              }
              add(product);
              toast.success(`${product.name} саватга қўшилди`);
            }}
            disabled={!product.inStock}
            className={cn('btn-primary w-full py-3 text-base', !product.inStock && 'opacity-50 cursor-not-allowed')}
          >
            Саватга қўшиш
          </button>
        </div>
      </div>
    </div>
  );
}

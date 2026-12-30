'use client';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { PublicProduct } from '@/types';
import { cn } from '@/lib/utils';
import { formatUnitPrice, isWeightUnit } from '@/lib/units';
import { useCartStore } from '@/lib/cartStore';

export function ProductCard({ product }: { product: PublicProduct }) {
  const add = useCartStore((s) => s.add);

  return (
    <div className="shop-product-card relative flex flex-col">
      <Link href={`/mahsulot/${product.id}`}>
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="w-full h-32 object-cover rounded-lg mb-2"
          />
        ) : (
          <div className="w-full h-32 bg-gray-100 rounded-lg flex items-center justify-center mb-2 text-3xl">
            {product.category?.icon || '📦'}
          </div>
        )}
        <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{product.name}</p>
        <p className="text-xs text-gray-400 line-clamp-1">{product.brand || product.author || ''}</p>
        <p className="font-black text-primary-700 text-base mt-1">{formatUnitPrice(product.salePrice)}{isWeightUnit(product.unit) && ` / ${product.unit}`}</p>
      </Link>

      {product.format === 'PDF' && (
        <span className="absolute top-2 left-2 bg-blue-600 text-white text-xs font-bold rounded-full px-2 py-0.5">
          📄 PDF
        </span>
      )}

      {!product.inStock && (
        <span className="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold rounded-full px-2 py-0.5">
          Тугади
        </span>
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
        className={cn(
          'btn-primary mt-2 py-2 text-xs w-full',
          !product.inStock && 'opacity-50 cursor-not-allowed'
        )}
      >
        Саватга қўшиш
      </button>
    </div>
  );
}

'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { shopProducts, shopCategories } from '@/lib/api';
import { PublicCategory, PublicProduct } from '@/types';
import { ProductGrid } from '@/components/product/ProductGrid';
import { cn } from '@/lib/utils';

export default function KatalogPage() {
  return (
    <Suspense>
      <KatalogContent />
    </Suspense>
  );
}

function KatalogContent() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');

  const { data: categoriesData } = useQuery({
    queryKey: ['shop-categories'],
    queryFn: () => shopCategories.list().then((r) => r.data as PublicCategory[]),
  });
  const categories = categoriesData || [];

  const { data, isLoading } = useQuery({
    queryKey: ['shop-products', search, selectedCategory],
    queryFn: () =>
      shopProducts
        .list({ search: search || undefined, category: selectedCategory || undefined, limit: 60 })
        .then((r) => r.data as { products: PublicProduct[]; total: number }),
    placeholderData: keepPreviousData,
  });

  const noResults = !isLoading && (data?.products.length || 0) === 0;

  const { data: randomProducts } = useQuery({
    queryKey: ['shop-products-random'],
    queryFn: () => shopProducts.random(10).then((r) => r.data as PublicProduct[]),
    enabled: noResults,
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-black text-gray-900 mb-1">Каталог</h1>
      <p className="text-sm text-gray-400 mb-4">{data ? `${data.total} та китоб топилди` : ''}</p>

      <div className="relative mb-6">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
        <input
          className="input pl-11"
          placeholder="Китоб номи, муаллиф ёки бренд бўйича қидириш..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Mobile: horizontal category pills */}
      <div className="md:hidden flex gap-2 mb-6 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCategory('')}
          className={cn(
            'flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all',
            !selectedCategory ? 'bg-primary-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          )}
        >
          Барчаси
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              'flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all',
              selectedCategory === cat.id ? 'bg-primary-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            )}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>

      <div className="md:grid md:grid-cols-[220px_1fr] md:gap-6 md:items-start">
        {/* Desktop: vertical category sidebar */}
        <aside className="hidden md:block card p-3 sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide px-3 mb-2">Категориялар</p>
          <div className="space-y-1">
            <button
              onClick={() => setSelectedCategory('')}
              className={cn(
                'w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold transition-all',
                !selectedCategory ? 'bg-primary-600 text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
              )}
            >
              Барчаси
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  'w-full flex items-center gap-2 text-left px-3 py-2.5 rounded-xl text-sm font-semibold transition-all',
                  selectedCategory === cat.id ? 'bg-primary-600 text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
                )}
              >
                <span className="shrink-0">{cat.icon}</span>
                <span className="truncate">{cat.name}</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="min-w-0">
          <ProductGrid products={data?.products || []} isLoading={isLoading} />

          {noResults && randomProducts && randomProducts.length > 0 && (
            <div className="mt-10">
              <h2 className="text-lg font-black text-gray-900 mb-4">Эҳтимол булар ёқар</h2>
              <ProductGrid products={randomProducts} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

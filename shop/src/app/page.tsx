'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { shopProducts, shopCategories } from '@/lib/api';
import { PublicCategory, PublicProduct } from '@/types';
import { ProductGrid } from '@/components/product/ProductGrid';

export default function HomePage() {
  const { data: topProducts, isLoading } = useQuery({
    queryKey: ['top-products'],
    queryFn: () => shopProducts.top().then((r) => r.data as PublicProduct[]),
  });

  // No sales history yet (new store) — fall back to a random selection so the
  // homepage never shows an empty "not found" box.
  const noTop = !isLoading && (topProducts?.length || 0) === 0;
  const { data: randomProducts, isLoading: randomLoading } = useQuery({
    queryKey: ['home-random-products'],
    queryFn: () => shopProducts.random(10).then((r) => r.data as PublicProduct[]),
    enabled: noTop,
  });

  const displayProducts = (noTop ? randomProducts : topProducts)?.slice(0, 10);
  const displayLoading = noTop ? randomLoading : isLoading;

  const { data: categoriesData } = useQuery({
    queryKey: ['shop-categories'],
    queryFn: () => shopCategories.list().then((r) => r.data as PublicCategory[]),
  });
  const categories = categoriesData || [];

  return (
    <div>
      {/* Hero */}
      <section
        className="relative overflow-hidden px-4 py-20 sm:py-28 text-white"
        style={{ background: 'linear-gradient(135deg, #2e1552, #4a2482 55%, #5c2fa0)' }}
      >
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/5 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-accent-500/10 blur-3xl" />

        <div className="relative max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <div className="text-center lg:text-left">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black mb-5 leading-tight">
              Билим — <span className="text-accent-400">бир қадам</span> нарида
            </h1>
            <p className="text-white/70 max-w-lg mx-auto lg:mx-0 mb-8 text-base sm:text-lg">
              Севимли китобларингизни танланг — қоғоз нусхада уйингизга етказиб берамиз ёки
              PDF форматда тасдиқдан сўнг дарҳол юклаб оласиз.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <Link href="/katalog" className="btn-accent px-8 py-3 text-base text-center">
                Каталогни кўриш
              </Link>
              <Link
                href="/royxatdan-otish"
                className="px-8 py-3 text-base text-center font-semibold rounded-xl border border-white/30 hover:bg-white/10 transition-colors"
              >
                Рўйхатдан ўтиш
              </Link>
            </div>

            <div className="flex items-center justify-center lg:justify-start gap-3 sm:gap-6 mt-10 text-xs sm:text-sm">
              <div>
                <p className="text-xl sm:text-2xl font-black text-accent-400">{categories.length || '10+'}</p>
                <p className="text-white/60">Категория</p>
              </div>
              <div className="w-px h-8 bg-white/20 shrink-0" />
              <div>
                <p className="text-xl sm:text-2xl font-black text-accent-400">PDF</p>
                <p className="text-white/60">Дарҳол юклаш</p>
              </div>
              <div className="w-px h-8 bg-white/20 shrink-0" />
              <div>
                <p className="text-xl sm:text-2xl font-black text-accent-400">24/7</p>
                <p className="text-white/60">Буюртма қабул</p>
              </div>
            </div>
          </div>

          {/* Decorative book stack */}
          <div className="hidden lg:flex justify-center">
            <div className="relative w-72 h-72">
              <div className="absolute inset-0 flex items-end justify-center gap-3">
                {[
                  { h: 'h-40', c: '#d4af37' },
                  { h: 'h-56', c: '#f5db8d' },
                  { h: 'h-48', c: '#8b5fc9' },
                  { h: 'h-64', c: '#ab8ad9' },
                ].map((b, i) => (
                  <div
                    key={i}
                    className={`w-14 ${b.h} rounded-t-lg rounded-b-sm shadow-2xl flex items-start justify-center pt-3 animate-fade-in`}
                    style={{ background: b.c, animationDelay: `${i * 100}ms` }}
                  >
                    <span className="text-2xl">📖</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category quick nav */}
      {categories.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 -mt-8 relative z-10">
          <div className="card p-3 flex gap-2 overflow-x-auto">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/katalog?category=${cat.id}`}
                className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-primary-50 hover:text-primary-700 transition-colors"
              >
                {cat.icon} {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Bestsellers (or a random pick when there's no sales history yet) */}
      <section className="max-w-6xl mx-auto px-4 pt-12 pb-16">
        <h2 className="text-xl font-black text-gray-900 mb-4">
          {noTop ? '📚 Китобларимиз' : '🔥 Кўп сотилган китоблар'}
        </h2>
        <ProductGrid products={displayProducts || []} isLoading={displayLoading} />

        {!displayLoading && (displayProducts?.length || 0) > 0 && (
          <div className="text-center mt-8">
            <Link href="/katalog" className="btn-primary inline-flex px-10 py-3 text-base">
              Ҳаммасини кўриш
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

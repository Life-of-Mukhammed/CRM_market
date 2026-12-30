'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useCartStore } from '@/lib/cartStore';
import { getCustomer, clearAuth } from '@/lib/auth';
import { shopOrders } from '@/lib/api';
import { Customer, Order } from '@/types';
import { formatMoney, formatDateTime, getOrderStatusLabel, getOrderStatusColor, cn } from '@/lib/utils';
import { isWeightUnit } from '@/lib/units';

export function Header() {
  const router = useRouter();
  const itemCount = useCartStore((s) => s.items.reduce((sum, i) => sum + (isWeightUnit(i.product.unit) ? 1 : i.quantity), 0));
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);

  // Read localStorage only after mount — avoids an SSR/client hydration mismatch.
  useEffect(() => {
    setCustomer(getCustomer());
  }, []);

  const { data: ordersData } = useQuery({
    queryKey: ['header-orders'],
    queryFn: () => shopOrders.list({ limit: 5 }).then((r) => r.data as { orders: Order[] }),
    enabled: profileOpen && !!customer,
  });

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(search.trim() ? `/katalog?search=${encodeURIComponent(search.trim())}` : '/katalog');
    setMenuOpen(false);
  };

  const handleLogout = () => {
    clearAuth();
    setCustomer(null);
    setProfileOpen(false);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-gray-100 shadow-sm">
      {/* Top strip */}
      <div
        className="text-center text-xs font-semibold text-white py-1.5 px-4"
        style={{ background: 'linear-gradient(135deg, #4a2482, #5c2fa0)' }}
      >
        📚 Энг сара китоблар — қоғозда ёки PDF форматда, дарҳол буюртма беринг
      </div>

      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md"
            style={{ background: 'linear-gradient(135deg, #4a2482, #5c2fa0)' }}
          >
            <span className="text-white font-black text-lg">I</span>
          </div>
          <div>
            <h1 className="font-black text-gray-900 text-lg leading-none">AYFA</h1>
            <p className="text-xs text-gray-400 mt-0.5">Китоб дўкони</p>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-gray-600 shrink-0">
          <Link href="/" className="hover:text-primary-700 transition-colors">Бош саҳифа</Link>
          <Link href="/katalog" className="hover:text-primary-700 transition-colors">Каталог</Link>
        </nav>

        <form onSubmit={submitSearch} className="hidden sm:block flex-1 max-w-xs">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
            <input
              className="input pl-9 py-2 text-sm"
              placeholder="Китоб қидириш..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </form>

        <div className="flex items-center gap-1 shrink-0">
          {/* Profile / auth */}
          <div className="relative">
            {customer ? (
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-100 transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">
                  {customer.name[0]?.toUpperCase()}
                </span>
              </button>
            ) : (
              <Link
                href="/royxatdan-otish"
                className="flex items-center gap-1.5 p-2 rounded-xl hover:bg-gray-100 transition-colors text-sm font-semibold text-gray-600"
              >
                <span className="text-xl">👤</span>
                <span className="hidden sm:inline">Рўйхатдан ўтиш</span>
              </Link>
            )}

            {customer && profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-72 card p-4 z-50 animate-slide-up">
                  <p className="font-bold text-gray-900">{customer.name}</p>
                  <p className="text-sm text-gray-400 mb-3">{customer.phone}</p>

                  <div className="border-t border-gray-100 pt-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                      Буюртмалар тарихи
                    </p>
                    {!ordersData || ordersData.orders.length === 0 ? (
                      <p className="text-sm text-gray-400 py-2">Ҳозирча буюртма йўқ</p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {ordersData.orders.map((order) => (
                          <div key={order.id} className="flex items-center justify-between text-sm">
                            <div className="min-w-0">
                              <span className={cn('badge text-[10px]', getOrderStatusColor(order.status))}>
                                {getOrderStatusLabel(order.status)}
                              </span>
                              <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(order.createdAt)}</p>
                            </div>
                            <span className="font-semibold text-gray-900 shrink-0">{formatMoney(order.totalAmount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <Link
                      href="/hisobim"
                      onClick={() => setProfileOpen(false)}
                      className="block text-center text-sm font-semibold text-primary-700 hover:underline mt-3"
                    >
                      Барчасини кўриш
                    </Link>
                  </div>

                  <button onClick={handleLogout} className="btn-secondary w-full mt-3 py-2 text-sm">
                    Чиқиш
                  </button>
                </div>
              </>
            )}
          </div>

          <Link href="/savatcha" className="relative p-2 rounded-xl hover:bg-gray-100 transition-colors">
            <span className="text-2xl">🛒</span>
            {itemCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </Link>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <span className="text-xl">{menuOpen ? '✕' : '☰'}</span>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-3 animate-slide-up">
          <form onSubmit={submitSearch} className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
            <input
              className="input pl-9 py-2 text-sm"
              placeholder="Китоб қидириш..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
          <Link href="/" onClick={() => setMenuOpen(false)} className="block font-semibold text-gray-700 py-1">
            Бош саҳифа
          </Link>
          <Link href="/katalog" onClick={() => setMenuOpen(false)} className="block font-semibold text-gray-700 py-1">
            Каталог
          </Link>
        </div>
      )}
    </header>
  );
}

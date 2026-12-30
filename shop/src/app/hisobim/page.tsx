'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { isAuthenticated, getCustomer, clearAuth } from '@/lib/auth';
import { shopOrders } from '@/lib/api';
import { Order } from '@/types';
import { formatMoney, formatDateTime, getOrderStatusLabel, getOrderStatusColor, cn } from '@/lib/utils';
import { formatQty } from '@/lib/units';
import { EmptyState } from '@/components/ui/EmptyState';

export default function HisobimPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const customer = getCustomer();

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace('/kirish?next=/hisobim');
      return;
    }
    setChecked(true);
  }, [router]);

  const { data } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => shopOrders.list().then((r) => r.data as { orders: Order[]; total: number }),
    enabled: checked,
  });

  if (!checked) return null;

  const handleLogout = () => {
    clearAuth();
    router.push('/');
  };

  const handleDownload = async (orderId: string, productId: string) => {
    try {
      const res = await shopOrders.download(orderId, productId);
      window.open(res.data.url, '_blank');
    } catch {
      toast.error('Файлни юклаб бўлмади');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="card p-4 flex items-center justify-between mb-6">
        <div>
          <p className="font-black text-gray-900">{customer?.name}</p>
          <p className="text-sm text-gray-400">{customer?.phone}</p>
        </div>
        <button onClick={handleLogout} className="btn-secondary px-4 py-2 text-sm">
          Чиқиш
        </button>
      </div>

      <h2 className="text-lg font-black text-gray-900 mb-4">Буюртмаларим</h2>

      {!data || data.orders.length === 0 ? (
        <EmptyState emoji="📋" title="Ҳозирча буюртма йўқ" />
      ) : (
        <div className="space-y-3">
          {data.orders.map((order) => (
            <div key={order.id} className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className={cn('badge', getOrderStatusColor(order.status))}>
                  {getOrderStatusLabel(order.status)}
                </span>
                <span className="text-xs text-gray-400">{formatDateTime(order.createdAt)}</span>
              </div>
              <div className="text-sm text-gray-600 mb-2">
                {order.items.map((item) => (
                  <div key={item.product} className="flex flex-wrap items-center justify-between gap-y-1 gap-x-2">
                    <span className="min-w-0 break-words">{item.name} × {formatQty(item.quantity, item.unit)}</span>
                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <span>{formatMoney(item.totalPrice)}</span>
                      {order.status === 'CONFIRMED' && item.format === 'PDF' && (
                        <button
                          onClick={() => handleDownload(order.id, item.product)}
                          className="btn-accent text-xs py-1 px-2"
                        >
                          📄 Юклаб олиш
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-gray-900 border-t border-gray-50 pt-2">
                <span>Жами:</span>
                <span>{formatMoney(order.totalAmount)}</span>
              </div>
              {order.status === 'CONFIRMED' && order.deliveryAddress && (
                <p className="text-xs text-green-600 mt-2">
                  🚚 Етказиб берилмоқда: {order.deliveryAddress}
                </p>
              )}
              {order.status === 'REJECTED' && order.rejectionReason && (
                <p className="text-xs text-red-500 mt-2">Сабаб: {order.rejectionReason}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

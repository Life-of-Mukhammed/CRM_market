'use client';
import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orders as ordersApi } from '@/lib/api';
import { Order, OrderStatus } from '@/types';
import { formatMoney, formatDateTime, getOrderStatusLabel, getOrderStatusColor, cn } from '@/lib/utils';
import { formatQty, formatUnitPrice } from '@/lib/units';
import { Modal } from '@/components/ui/Modal';
import toast from 'react-hot-toast';

const statusFilters: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: 'Барчаси' },
  { value: 'PENDING', label: 'Кутилмоқда' },
  { value: 'CONFIRMED', label: 'Тасдиқланди' },
  { value: 'REJECTED', label: 'Рад этилди' },
];

export default function OnlineBuyurtmalar() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  const { data } = useQuery({
    queryKey: ['online-orders', status, page],
    queryFn: () => ordersApi.list({ status: status || undefined, page, limit: 20 }).then((r) => r.data),
  });

  const ordersList: Order[] = data?.orders || [];

  const customerName = (order: Order) => (typeof order.customer === 'string' ? '—' : order.customer.name);
  const customerPhone = (order: Order) => (typeof order.customer === 'string' ? '' : order.customer.phone);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['online-orders'] });

  const handleConfirm = async (order: Order) => {
    setBusy(true);
    try {
      await ordersApi.confirm(order.id);
      toast.success('Буюртма тасдиқланди');
      setSelectedOrder(null);
      refresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Хатолик юз берди');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (order: Order) => {
    setBusy(true);
    try {
      await ordersApi.reject(order.id, rejectReason || undefined);
      toast.success('Буюртма рад этилди');
      setSelectedOrder(null);
      setRejectReason('');
      refresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Хатолик юз берди');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">Онлайн буюртмалар</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Онлайн дўкондан келган буюртмаларни тасдиқлаш ёки рад этиш
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => { setStatus(f.value); setPage(1); }}
              className={cn(
                'flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                status === f.value
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-400'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 dark:border-dark-700">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Мижоз</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Сана</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Сумма</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Статус</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-dark-700">
                {ordersList.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-dark-700 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{customerName(order)}</p>
                      <p className="text-xs text-gray-400">{customerPhone(order)}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">
                      {formatMoney(order.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn('badge', getOrderStatusColor(order.status))}>
                        {getOrderStatusLabel(order.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setSelectedOrder(order)} className="text-xs text-primary-600 hover:underline">
                        Кўриш
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ordersList.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <p className="text-4xl mb-2">🌐</p>
                <p>Онлайн буюртма йўқ</p>
              </div>
            )}
          </div>

          {data && data.total > 20 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-dark-700">
              <p className="text-sm text-gray-500">Жами: {data.total} та буюртма</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40"
                >
                  ← Олдинги
                </button>
                <span className="btn-secondary py-1.5 px-3 text-sm">{page}</span>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * 20 >= data.total}
                  className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40"
                >
                  Кейинги →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedOrder && (
        <Modal
          open={!!selectedOrder}
          onClose={() => { setSelectedOrder(null); setRejectReason(''); }}
          title={`Буюртма: ${customerName(selectedOrder)}`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Сана</p>
                <p className="font-semibold">{formatDateTime(selectedOrder.createdAt)}</p>
              </div>
              <div>
                <p className="text-gray-500">Телефон</p>
                <p className="font-semibold">{customerPhone(selectedOrder)}</p>
              </div>
              <div>
                <p className="text-gray-500">Статус</p>
                <span className={cn('badge', getOrderStatusColor(selectedOrder.status))}>
                  {getOrderStatusLabel(selectedOrder.status)}
                </span>
              </div>
            </div>

            {selectedOrder.customerNote && (
              <div className="border-t border-gray-100 dark:border-dark-700 pt-3">
                <p className="text-gray-500 text-sm">Изоҳ</p>
                <p className="text-sm">{selectedOrder.customerNote}</p>
              </div>
            )}

            {selectedOrder.deliveryAddress && (
              <div className="border-t border-gray-100 dark:border-dark-700 pt-3">
                <p className="text-gray-500 text-sm">Етказиб бериш манзили</p>
                <p className="text-sm font-medium">{selectedOrder.deliveryAddress}</p>
              </div>
            )}

            <div className="border-t border-gray-100 dark:border-dark-700 pt-3">
              <p className="text-gray-500 text-sm mb-2">Тўлов чеки</p>
              <a href={selectedOrder.paymentProofImage} target="_blank" rel="noopener noreferrer">
                <img
                  src={selectedOrder.paymentProofImage}
                  alt="Тўлов чеки"
                  className="max-h-64 rounded-xl border border-gray-200 dark:border-dark-700 hover:opacity-90 transition-opacity"
                />
              </a>
              <p className="text-xs text-gray-400 mt-1">Катталаштириш учун босинг</p>
            </div>

            <div className="border-t border-gray-100 dark:border-dark-700 pt-4">
              <p className="font-semibold mb-3">Маҳсулотлар</p>
              <div className="space-y-2">
                {selectedOrder.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <div>
                      <p className="font-medium text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                        {item.name}
                        {item.format === 'PDF' && (
                          <span className="badge bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">📄 PDF</span>
                        )}
                      </p>
                      <p className="text-gray-400 text-xs">{formatQty(item.quantity, item.unit)} × {formatUnitPrice(item.unitPrice)}</p>
                    </div>
                    <span className="font-bold text-gray-900 dark:text-white">{formatMoney(item.totalPrice)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-gray-100 dark:border-dark-700 pt-3 flex justify-between font-black text-lg">
              <span>Жами:</span>
              <span className="text-primary-700 dark:text-primary-400">{formatMoney(selectedOrder.totalAmount)}</span>
            </div>

            {selectedOrder.status === 'REJECTED' && selectedOrder.rejectionReason && (
              <p className="text-sm text-red-500">Рад этиш сабаби: {selectedOrder.rejectionReason}</p>
            )}

            {selectedOrder.status === 'PENDING' && (
              <div className="border-t border-gray-100 dark:border-dark-700 pt-4 space-y-3">
                <input
                  className="input"
                  placeholder="Рад этиш сабаби (ихтиёрий)"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleReject(selectedOrder)}
                    disabled={busy}
                    className="btn-danger flex-1 py-2.5"
                  >
                    Рад этиш
                  </button>
                  <button
                    onClick={() => handleConfirm(selectedOrder)}
                    disabled={busy}
                    className="btn-primary flex-1 py-2.5"
                  >
                    Тасдиқлаш
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </DashboardLayout>
  );
}

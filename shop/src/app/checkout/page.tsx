'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { isAuthenticated } from '@/lib/auth';
import { useCartStore } from '@/lib/cartStore';
import { shopOrders, shopSettings } from '@/lib/api';
import { ShopSettings } from '@/types';
import { formatMoney } from '@/lib/utils';
import { formatQty, lineTotal } from '@/lib/units';

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clear } = useCartStore();
  const [note, setNote] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checked, setChecked] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace('/kirish?next=/checkout');
      return;
    }
    setChecked(true);
  }, [router]);

  const { data: bankSettings } = useQuery({
    queryKey: ['shop-settings'],
    queryFn: () => shopSettings.get().then((r) => r.data as ShopSettings),
    enabled: checked,
  });

  if (!checked) return null;

  const total = items.reduce((sum, i) => sum + lineTotal(i.product.salePrice, i.quantity), 0);
  const hasPhysical = items.some((i) => i.product.format !== 'PDF');

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center text-gray-400">
        <p className="text-5xl mb-3">🛒</p>
        <p className="font-semibold">Саватча бўш</p>
      </div>
    );
  }

  const handleCopyCard = () => {
    if (!bankSettings?.bankCardNumber) return;
    navigator.clipboard.writeText(bankSettings.bankCardNumber.replace(/\s/g, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileSelect = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProofPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!proofPreview) {
      toast.error('Тўлов чеки скриншотини юкланг');
      return;
    }
    if (hasPhysical && !deliveryAddress.trim()) {
      toast.error('Етказиб бериш манзилини киритинг');
      return;
    }

    setSubmitting(true);
    try {
      await shopOrders.create({
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity, unit: i.product.unit })),
        customerNote: note || undefined,
        deliveryAddress: hasPhysical ? deliveryAddress : undefined,
        paymentProofImage: proofPreview,
      });
      clear();
      toast.success('Буюртма қабул қилинди! Тасдиқдан кейин хабар берамиз.');
      router.push('/hisobim');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Буюртмани жойлаштириб бўлмади');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-black text-gray-900 mb-6">Буюртмани расмийлаштириш</h1>

      <div className="card p-4 mb-4 divide-y divide-gray-50">
        {items.map((item) => (
          <div key={item.product.id} className="py-2 flex justify-between text-sm">
            <span className="text-gray-700">{item.product.name} × {formatQty(item.quantity, item.product.unit)}</span>
            <span className="font-semibold text-gray-900">{formatMoney(lineTotal(item.product.salePrice, item.quantity))}</span>
          </div>
        ))}
      </div>

      <div className="card p-4 flex items-center justify-between mb-4">
        <span className="text-gray-600">Жами:</span>
        <span className="text-2xl font-black text-gray-900">{formatMoney(total)}</span>
      </div>

      {/* Payment instructions */}
      <div className="card p-4 mb-4 border-l-4 border-l-accent-500">
        <p className="font-bold text-gray-900 mb-3">💳 Тўлов учун реквизитлар</p>
        {bankSettings?.bankCardNumber ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-gray-50 rounded-xl px-4 py-3 mb-2">
              <div className="min-w-0">
                <p className="font-mono font-bold text-base sm:text-lg text-gray-900 break-all">
                  {bankSettings.bankCardNumber}
                </p>
                {bankSettings.bankCardHolder && (
                  <p className="text-xs text-gray-500">{bankSettings.bankCardHolder}</p>
                )}
              </div>
              <button onClick={handleCopyCard} className="btn-secondary text-xs py-1.5 px-3 shrink-0 self-start sm:self-auto">
                {copied ? '✓ Нусхаланди' : 'Нусхалаш'}
              </button>
            </div>
            <p className="text-sm text-gray-600">
              Телефон: <span className="font-semibold">{bankSettings.paymentPhone}</span>
            </p>
            <p className="text-xs text-gray-400 mt-2">
              Юқоридаги картага тўловни амалга оширинг, сўнг чек скриншотини қуйида юкланг.
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-400">Тўлов реквизитлари юкланмоқда...</p>
        )}
      </div>

      {/* Payment proof upload */}
      <div className="card p-4 mb-4">
        <label className="text-sm font-semibold text-gray-700 mb-2 block">Тўлов чеки скриншоти *</label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
          }}
          className="input"
        />
        {proofPreview && (
          <img src={proofPreview} alt="Чек" className="mt-3 max-h-48 rounded-xl border border-gray-200" />
        )}
      </div>

      {hasPhysical && (
        <div className="card p-4 mb-4">
          <label className="text-sm font-semibold text-gray-700 mb-2 block">Етказиб бериш манзили *</label>
          <textarea
            className="input"
            rows={3}
            placeholder="Шаҳар, туман, кўча, уй рақами..."
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
          />
        </div>
      )}

      <textarea
        className="input mb-4"
        rows={2}
        placeholder="Изоҳ (ихтиёрий)..."
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <button onClick={handleSubmit} disabled={submitting} className="btn-primary w-full py-3 text-base">
        {submitting ? 'Юборилмоқда...' : 'Буюртмани тасдиқлаш'}
      </button>
    </div>
  );
}

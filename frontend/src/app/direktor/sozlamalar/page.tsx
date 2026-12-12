'use client';
import { useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settings as settingsApi, categories as categoriesApi } from '@/lib/api';
import { Settings, Category } from '@/types';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from '@/lib/utils';

const schema = z.object({
  bankCardNumber: z.string().min(1, 'Карта рақами киритилиши шарт'),
  bankCardHolder: z.string().optional(),
  paymentPhone: z.string().min(1, 'Телефон рақами киритилиши шарт'),
});

type FormData = z.infer<typeof schema>;

export default function SozlamalarPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get().then((r) => r.data as Settings),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (data) {
      reset({
        bankCardNumber: data.bankCardNumber,
        bankCardHolder: data.bankCardHolder || '',
        paymentPhone: data.paymentPhone,
      });
    }
  }, [data, reset]);

  const saveMutation = useMutation({
    mutationFn: (payload: FormData) => settingsApi.update(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Созламалар сақланди');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Хатолик';
      toast.error(msg);
    },
  });

  const onSubmit = (payload: FormData) => saveMutation.mutate(payload);

  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data as Category[]),
  });
  const categoriesList = categoriesData || [];

  const toggleVisibilityMutation = useMutation({
    mutationFn: ({ id, visibleInShop }: { id: string; visibleInShop: boolean }) =>
      categoriesApi.update(id, { visibleInShop }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Хатолик';
      toast.error(msg);
    },
  });

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-6 space-y-6 max-w-xl">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">Созламалар</h1>
          <p className="text-gray-500 text-sm mt-1">
            Онлайн дўконда мижозларга кўрсатиладиган тўлов реквизитлари
          </p>
        </div>

        {isLoading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="card p-5 space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">
                Банк карта рақами *
              </label>
              <input {...register('bankCardNumber')} className="input" placeholder="8600 0000 0000 0000" />
              {errors.bankCardNumber && <p className="text-red-500 text-xs mt-1">{errors.bankCardNumber.message}</p>}
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">
                Карта эгасининг исми (ихтиёрий)
              </label>
              <input {...register('bankCardHolder')} className="input" placeholder="MUHAMMADALI A" />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">
                Тўлов учун телефон рақами *
              </label>
              <input {...register('paymentPhone')} className="input" placeholder="+998901234567" />
              {errors.paymentPhone && <p className="text-red-500 text-xs mt-1">{errors.paymentPhone.message}</p>}
            </div>

            <button type="submit" disabled={saveMutation.isPending} className="btn-primary w-full py-2.5">
              {saveMutation.isPending ? 'Сақланмоқда...' : 'Сақлаш'}
            </button>
          </form>
        )}

        <div>
          <h2 className="text-lg font-black text-gray-900 dark:text-white">Онлайн дўконда кўринадиган категориялар</h2>
          <p className="text-gray-500 text-sm mt-1">
            Ёқилган категориядаги барча маҳсулотлар дарҳол онлайн дўконда кўринади
          </p>
        </div>

        {categoriesLoading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : categoriesList.length === 0 ? (
          <div className="card p-6 text-center text-gray-400">Ҳали категория йўқ</div>
        ) : (
          <div className="card divide-y divide-gray-50 dark:divide-dark-700">
            {categoriesList.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="text-xl">{cat.icon || '📦'}</span>
                  <span className="font-semibold text-gray-900 dark:text-white">{cat.name}</span>
                </div>
                <button
                  onClick={() =>
                    toggleVisibilityMutation.mutate({ id: cat.id, visibleInShop: !cat.visibleInShop })
                  }
                  disabled={toggleVisibilityMutation.isPending}
                  className={cn(
                    'relative w-12 h-7 rounded-full transition-colors duration-200 shrink-0',
                    cat.visibleInShop ? 'bg-green-500' : 'bg-gray-300 dark:bg-dark-600'
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200',
                      cat.visibleInShop && 'translate-x-5'
                    )}
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

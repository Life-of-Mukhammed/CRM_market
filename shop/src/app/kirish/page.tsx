'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { shopAuth } from '@/lib/api';
import { setAuth } from '@/lib/auth';

export default function KirishPage() {
  return (
    <Suspense>
      <KirishForm />
    </Suspense>
  );
}

function KirishForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/';
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await shopAuth.login(phone, password);
      setAuth(res.data.token, res.data.customer);
      router.push(next);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Телефон ёки парол нотўғри');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="text-2xl font-black text-gray-900 mb-6 text-center">Кириш</h1>
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          className="input"
          placeholder="Телефон рақами"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Парол"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Кирилмоқда...' : 'Кириш'}
        </button>
      </form>
      <p className="text-sm text-gray-500 text-center mt-4">
        Ҳисобингиз йўқми?{' '}
        <Link href="/royxatdan-otish" className="text-primary-700 font-semibold">
          Рўйхатдан ўтиш
        </Link>
      </p>
    </div>
  );
}

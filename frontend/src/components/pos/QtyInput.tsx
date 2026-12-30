'use client';
import { useState } from 'react';
import { convertQty, isWeightUnit, roundQty } from '@/lib/units';
import { cn } from '@/lib/utils';

interface QtyInputProps {
  quantity: number;
  unit: string;
  onChange: (quantity: number) => void;
}

// `quantity` is always in the product's own unit. For weighed goods the person
// can switch the box between кг and грамм and type whichever is handier.
export function QtyInput({ quantity, unit, onChange }: QtyInputProps) {
  const weight = isWeightUnit(unit);
  const [entryUnit, setEntryUnit] = useState(unit);
  // Raw text while typing, so "0", "0." or an empty box don't change the cart.
  const [draft, setDraft] = useState<string | null>(null);
  const shownUnit = weight ? entryUnit : unit;

  const handleChange = (text: string) => {
    setDraft(text);
    const value = Number(text.replace(',', '.'));
    if (!Number.isFinite(value)) return;
    const next = roundQty(convertQty(value, shownUnit, unit));
    if (next > 0) onChange(next);
  };

  return (
    <>
      <input
        type="text"
        inputMode="decimal"
        aria-label="Миқдор"
        value={draft ?? String(roundQty(convertQty(quantity, unit, shownUnit)))}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => setDraft(null)}
        className="w-14 text-center text-sm font-bold border border-gray-200 dark:border-dark-600 rounded-lg py-1 bg-transparent dark:text-white"
      />
      {weight && (
        <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-dark-600 order-last">
          {['кг', 'грамм'].map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                setDraft(null);
                setEntryUnit(u);
              }}
              className={cn(
                'px-2 py-1 text-xs font-semibold',
                shownUnit === u ? 'bg-primary-600 text-white' : 'text-gray-500'
              )}
            >
              {u === 'грамм' ? 'г' : u}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

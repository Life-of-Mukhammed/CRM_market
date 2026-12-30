import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CartItem, PublicProduct } from '@/types';
import { qtyStep, roundQty } from '@/lib/units';

interface CartState {
  items: CartItem[];
  add: (product: PublicProduct, qty?: number) => void;
  updateQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (product, qty = product.unit === 'кг' ? 1 : qtyStep(product.unit)) => {
        const existing = get().items.find((i) => i.product.id === product.id);
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.product.id === product.id ? { ...i, quantity: roundQty(i.quantity + qty) } : i
            ),
          });
          return;
        }
        set({ items: [...get().items, { product, quantity: qty }] });
      },
      updateQty: (productId, qty) => {
        if (qty <= 0) {
          set({ items: get().items.filter((i) => i.product.id !== productId) });
          return;
        }
        set({
          items: get().items.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i)),
        });
      },
      remove: (productId) => {
        set({ items: get().items.filter((i) => i.product.id !== productId) });
      },
      clear: () => set({ items: [] }),
    }),
    { name: 'shop_cart' }
  )
);

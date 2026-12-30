export const UNITS = ['дона', 'кг', 'грамм', 'мл', 'қути'];

const GRAMS_PER_UNIT: Record<string, number> = { 'кг': 1000, 'грамм': 1 };

export function isWeightUnit(unit?: string): boolean {
  return !!unit && unit in GRAMS_PER_UNIT;
}

export function roundQty(quantity: number): number {
  return Math.round(quantity * 1000) / 1000;
}

export function convertQty(quantity: number, from: string, to: string): number {
  const a = GRAMS_PER_UNIT[from];
  const b = GRAMS_PER_UNIT[to];
  if (!a || !b || a === b) return quantity;
  return roundQty((quantity * a) / b);
}

// Price per unit moves the opposite way to quantity: 50 000 / кг = 50 / грамм.
export function convertPrice(price: number, from: string, to: string): number {
  const a = GRAMS_PER_UNIT[from];
  const b = GRAMS_PER_UNIT[to];
  if (!a || !b || a === b) return price;
  return Math.round(((price * b) / a) * 1e5) / 1e5;
}

// How much one press of +/− changes the cart.
export function qtyStep(unit: string): number {
  if (unit === 'кг') return 0.1;
  if (unit === 'грамм') return 100;
  return 1;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity);
}

export function formatQty(quantity: number, unit?: string): string {
  return unit ? `${roundQty(quantity)} ${unit}` : `${roundQty(quantity)}`;
}

// Per-gram prices are often fractional, so unlike formatMoney keep 2 decimals.
export function formatUnitPrice(price: number): string {
  return new Intl.NumberFormat('uz-Cyrl', { maximumFractionDigits: 2 }).format(price) + ' сўм';
}

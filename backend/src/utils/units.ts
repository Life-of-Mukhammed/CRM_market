// Weight can be kept in kilograms or grams. Quantities and prices are always
// stored in the product's own unit; these helpers translate between the two.
const GRAMS_PER_UNIT: Record<string, number> = { 'кг': 1000, 'грамм': 1 };

// 3 decimals of a kilogram is exactly one gram. Rounding here also stops
// float drift (10 - 0.1 - 0.2 = 9.700000000000001) building up in stock.
export function roundQty(quantity: number): number {
  return Math.round(quantity * 1000) / 1000;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity);
}

// Units that can't be converted into each other (or an unknown source unit)
// leave the quantity as it is.
export function convertQty(quantity: number, from: string | undefined, to: string | undefined): number {
  const a = from ? GRAMS_PER_UNIT[from] : undefined;
  const b = to ? GRAMS_PER_UNIT[to] : undefined;
  if (!a || !b || a === b) return quantity;
  return (quantity * a) / b;
}

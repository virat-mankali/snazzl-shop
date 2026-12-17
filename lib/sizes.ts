// Must match `productSize` in snazzl-convex/convex/lib/productSizes.ts.
export const LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL", "Free size"] as const;
export type LetterSize = (typeof LETTER_SIZES)[number];
export type ProductSize = number | LetterSize;
export type VariantRow = { color: string; size: ProductSize; quantity: number };

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const SIZE_SETS = {
  Letter: [...LETTER_SIZES] as ProductSize[],
  Waist: range(13, 21).map(n => n * 2) as ProductSize[], // 26–42
  Shoe: range(4, 12) as ProductSize[],
};
export type SizeSet = keyof typeof SIZE_SETS;
export const SIZE_SET_NAMES = Object.keys(SIZE_SETS) as SizeSet[];

export function compareSizes(a: ProductSize, b: ProductSize) {
  if (typeof a === "number") return typeof b === "number" ? a - b : -1;
  return typeof b === "number" ? 1 : LETTER_SIZES.indexOf(a) - LETTER_SIZES.indexOf(b);
}

/** The set whose options cover the most saved sizes; Letter for a new product. */
export function inferSizeSet(sizes: readonly ProductSize[]): SizeSet {
  if (!sizes.length) return "Letter";
  return SIZE_SET_NAMES.reduce((best, name) => {
    const hits = (set: SizeSet) => sizes.filter(size => SIZE_SETS[set].includes(size)).length;
    return hits(name) > hits(best) ? name : best;
  });
}

export function stockedSizes(rows: readonly VariantRow[]) {
  return [...new Set(rows.filter(row => row.quantity > 0).map(row => row.size))].sort(compareSizes);
}

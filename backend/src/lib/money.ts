export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;
export const numericToCents = (value: string): number => Math.round(Number(value) * 100);
export const centsToNumeric = (cents: number): string => (cents / 100).toFixed(2);

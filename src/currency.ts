export const CURRENCY_CODE = 'COP';
export const CURRENCY_LABEL = 'COP — Peso colombiano';

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: CURRENCY_CODE,
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number) {
  return currencyFormatter.format(value);
}
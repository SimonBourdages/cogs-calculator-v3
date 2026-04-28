export function formatCurrency(value) {
  if (value === 0) return '$0';
  if (Math.abs(value) < 0.01) return '< $0.01';
  if (Math.abs(value) >= 1_000_000) {
    return '$' + (value / 1_000_000).toFixed(2) + 'M';
  }
  if (Math.abs(value) >= 1_000) {
    return '$' + (value / 1_000).toFixed(2) + 'K';
  }
  return '$' + value.toFixed(2);
}

export function formatCurrencyFull(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

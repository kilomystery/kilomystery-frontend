const formatter = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

export function euro(cents: number) {
  return formatter.format(cents / 100);
}

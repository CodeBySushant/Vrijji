export const npr = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-IN');

export const stockLabel = (n) => {
  if (n <= 0) return { cls: 'out', text: 'Out of stock' };
  if (n <= 2) return { cls: 'low', text: 'Only ' + n + ' left' };
  return { cls: 'in', text: 'In stock' };
};

export const MODES = [
  { id: 'AIR', name: 'Air cargo', time: '3-5 days', note: 'Fastest. Best for small, urgent parts.' },
  { id: 'COURIER', name: 'Express courier', time: '5-7 days', note: 'Door to door with full tracking.' },
  { id: 'ROAD', name: 'Road transport', time: '10-15 days', note: 'Cheapest. Best for heavy items.' },
];

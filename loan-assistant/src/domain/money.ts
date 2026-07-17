// Pure money/formatting helpers ported verbatim from the prototype.
// Amounts are always rendered with Latin digits in both locales.

export function fmt(amount: number): string {
  return 'SAR ' + amount.toLocaleString('en-US');
}

export function fmtNumber(amount: number): string {
  return amount.toLocaleString('en-US');
}

export function installment(amount: number, months: number): number {
  const rate = 0.055;
  const total = amount * (1 + rate * (months / 12));
  return Math.round(total / months);
}

export interface AmountRange {
  min: number;
  max: number;
}

export function estimatedRange(amount: number): AmountRange {
  return {
    min: Math.round((amount * 0.9) / 100) * 100,
    max: Math.round((amount * 1.1) / 100) * 100,
  };
}

export function nowTime(): string {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function formatRequestDate(date: Date): string {
  const day = date.getDate();
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${month} ${year}, ${time}`;
}

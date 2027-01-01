const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const pad = (n: number) => String(n).padStart(2, '0');

export function toApiDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

export function fromApiDate(value: string): Date {
  const [y, mo, d, h, mi] = value.split(/[- :T]/).map(Number);
  return new Date(y, mo - 1, d, h, mi);
}

export const formatDay = (d: Date) => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const formatTime = (d: Date) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
export const formatDateTime = (d: Date) => `${formatDay(d)} • ${formatTime(d)}`;
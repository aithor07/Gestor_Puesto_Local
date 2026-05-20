export function getStartOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function toSQLiteDate(date: Date): string {
  return date.toISOString().replace('T', ' ').replace('.000Z', '').replace('Z', '');
}

export function parseSQLiteDate(dateStr: string): Date {
  return new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
}

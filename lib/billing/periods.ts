export function addMonths(timestamp: number, months: number): number {
  if (!Number.isInteger(months)) throw new RangeError("months must be an integer");
  const source = new Date(timestamp);
  if (Number.isNaN(source.getTime())) throw new RangeError("timestamp must be a valid epoch");

  const targetMonth = source.getUTCMonth() + months;
  const target = new Date(Date.UTC(
    source.getUTCFullYear(),
    targetMonth,
    1,
    source.getUTCHours(),
    source.getUTCMinutes(),
    source.getUTCSeconds(),
    source.getUTCMilliseconds(),
  ));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(source.getUTCDate(), lastDay));
  return target.getTime();
}

export function sepayProUntil(
  now: number,
  currentSepayUntil: number | null,
  currentPolarUntil: number | null,
  months: number,
): number {
  return addMonths(Math.max(now, currentSepayUntil ?? 0, currentPolarUntil ?? 0), months);
}

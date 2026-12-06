/** Minimal 5-field cron evaluator (minute hour dom month dow). Local timezone. */

const FIELD = /^(\*(\/\d+)?|\d+(-\d+)?(\/\d+)?(,(\d+(-\d+)?(\/\d+)?))*)$/;

function parsePart(part: string, min: number, max: number): Set<number> {
  const out = new Set<number>();
  if (part === "*") {
    for (let i = min; i <= max; i++) out.add(i);
    return out;
  }
  for (const chunk of part.split(",")) {
    const [range, stepRaw] = chunk.split("/");
    const step = stepRaw ? Number(stepRaw) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid cron step: ${chunk}`);
    if (range === "*") {
      for (let i = min; i <= max; i += step) out.add(i);
      continue;
    }
    const [a, b] = range.split("-").map(Number);
    const start = a;
    const end = b == null ? a : b;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end) {
      throw new Error(`Invalid cron range: ${chunk}`);
    }
    for (let i = start; i <= end; i += step) out.add(i);
  }
  return out;
}

export function validateCron(expression: string): string {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error("Cron must have 5 fields: minute hour day month weekday");
  for (const p of parts) {
    if (!FIELD.test(p)) throw new Error(`Invalid cron field: ${p}`);
  }
  parsePart(parts[0], 0, 59);
  parsePart(parts[1], 0, 23);
  parsePart(parts[2], 1, 31);
  parsePart(parts[3], 1, 12);
  parsePart(parts[4], 0, 6);
  return parts.join(" ");
}

export function nextCronDate(expression: string, from = new Date()): Date {
  const cron = validateCron(expression);
  const [minF, hourF, domF, monF, dowF] = cron.split(" ");
  const minutes = parsePart(minF, 0, 59);
  const hours = parsePart(hourF, 0, 23);
  const doms = parsePart(domF, 1, 31);
  const months = parsePart(monF, 1, 12);
  const dows = parsePart(dowF, 0, 6);

  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  for (let i = 0; i < 366 * 24 * 60; i++) {
    if (
      months.has(cursor.getMonth() + 1) &&
      doms.has(cursor.getDate()) &&
      dows.has(cursor.getDay()) &&
      hours.has(cursor.getHours()) &&
      minutes.has(cursor.getMinutes())
    ) {
      return new Date(cursor.getTime());
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  throw new Error("Unable to resolve next cron run");
}

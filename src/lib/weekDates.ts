/**
 * Utilidades puras para fechas locales en formato "YYYY-MM-DD".
 * Nunca usan toISOString() para evitar desfases de zona horaria (UTC).
 */

const DAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

const DAY_SHORT_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

const MONTH_SHORT_LABELS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

export interface WeekDay {
  iso: string;
  label: string;
  shortLabel: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function parseIso(iso: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    throw new Error(`Fecha ISO inválida: ${iso}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/** Construye un Date local (mediodía) a partir de "YYYY-MM-DD". */
function isoToLocalDate(iso: string): Date {
  const { year, month, day } = parseIso(iso);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function localDateToIso(date: Date): string {
  return toIso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function getTodayIso(): string {
  return localDateToIso(new Date());
}

export function addDaysIso(iso: string, delta: number): string {
  const date = isoToLocalDate(iso);
  date.setDate(date.getDate() + delta);
  return localDateToIso(date);
}

/** Devuelve el lunes de la semana que contiene `anchorIso`. */
export function getWeekStartIso(anchorIso: string): string {
  const date = isoToLocalDate(anchorIso);
  const dayOfWeek = date.getDay(); // 0 = domingo
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addDaysIso(anchorIso, offsetToMonday);
}

/** Devuelve los 7 días Lunes–Domingo de la semana que contiene `anchorIso`. */
export function getWeekDays(anchorIso: string): WeekDay[] {
  const startIso = getWeekStartIso(anchorIso);
  const todayIso = getTodayIso();

  return Array.from({ length: 7 }, (_, index) => {
    const iso = addDaysIso(startIso, index);
    const date = isoToLocalDate(iso);
    const dayIndex = date.getDay();
    return {
      iso,
      label: DAY_LABELS[dayIndex],
      shortLabel: DAY_SHORT_LABELS[dayIndex],
      dayNumber: date.getDate(),
      monthShort: MONTH_SHORT_LABELS[date.getMonth()],
      isToday: iso === todayIso,
    };
  });
}

/** Ej.: "Mié 9 dic". */
export function formatScheduledDateEs(iso: string): string {
  const date = isoToLocalDate(iso);
  return `${DAY_SHORT_LABELS[date.getDay()]} ${date.getDate()} ${MONTH_SHORT_LABELS[date.getMonth()]}`;
}

/** Ej.: "Lun 7 dic – Dom 13 dic". */
export function formatWeekRangeEs(anchorIso: string): string {
  const startIso = getWeekStartIso(anchorIso);
  const endIso = addDaysIso(startIso, 6);
  return `${formatScheduledDateEs(startIso)} – ${formatScheduledDateEs(endIso)}`;
}

/** true si `iso` es anterior a hoy (comparación lexicográfica segura en ISO). */
export function isBeforeToday(iso: string): boolean {
  return iso < getTodayIso();
}

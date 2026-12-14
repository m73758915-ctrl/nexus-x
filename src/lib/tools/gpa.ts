/**
 * The one place a grade point average is turned into text.
 *
 * The GPA tool and the Command Center both show this number, so they call the
 * same function: a student who reads 3.52 in the tool must never read 3.53 on
 * the dashboard because two formatters disagreed about rounding.
 */
export function formatGradePoint(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

/** Hours and minutes, the way the study timetable states a weekly total. */
export function splitMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Number.isFinite(totalMinutes) && totalMinutes > 0 ? Math.round(totalMinutes) : 0;
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

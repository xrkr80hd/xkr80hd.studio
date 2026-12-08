// "What this means": turns one person's answers into their number and their cost.
// No server imports, so the survey page and the emails share the same math.

// Shown before they answer, after they submit, and in their copy.
export const PRIVACY = 'Your answers are private. Only management sees individual answers. Classmates only see the room\u2019s combined results, with no names.';

export const DEFAULT_WEEKS = 50;
export const DEFAULT_HOURS = 50;
export const DAYS_A_WEEK = 5;

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};

// a: answers (goal, commission, weeks, hours). defaultCommission: the admin's default.
export function lesson(a = {}, defaultCommission = null) {
  const goal = num(a.goal);
  const commission = num(a.commission) || num(defaultCommission);
  const weeks = Math.min(num(a.weeks) || DEFAULT_WEEKS, 52);
  const hours = Math.min(num(a.hours) || DEFAULT_HOURS, 100);
  const carsYear = goal && commission ? goal / commission : null;
  return {
    goal,
    commission,
    usedDefaultCommission: !num(a.commission) && !!commission,
    weeks,
    hours,
    carsYear,
    carsMonth: carsYear ? carsYear / 12 : null,
    carsWeek: carsYear ? carsYear / weeks : null,
    carsDay: carsYear ? carsYear / weeks / DAYS_A_WEEK : null,
    hourValue: goal ? goal / (weeks * hours) : null,
  };
}

// Cars round to one decimal under 10 (2.4 a day), whole numbers above.
export function cars(n) {
  if (n == null) return '—';
  return n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n));
}

export function dollars(n) {
  return n == null ? '—' : `$${Math.round(n).toLocaleString('en-US')}`;
}

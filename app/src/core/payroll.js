/** Payroll: wage ISR, the employment subsidy and IMSS, SAR and Infonavit contributions. */
import { round } from './money.js';
import { isrTariff } from './taxes.js';
import { daysBetween } from './dates.js';

/** Values for 2026. They change every year, so they can be edited in the payroll settings. */
export const PAY_DEFAULTS = { uma: 117.31, minWage: 315.04, subsidy: 536.22, subsidyLimit: 11492.66, riskPremium: 0.54355, year: 2026 };
/** Employer's old-age rate by contribution salary measured in UMA (2026 column of the transition table). */
const CEAV = [[1.5, 3.676], [2, 4.851], [2.5, 5.556], [3, 6.026], [3.5, 6.361], [4, 6.613], [Infinity, 7.513]];

export const vacationDays = (years) => (years <= 5 ? 10 + 2 * Math.max(1, years) : 20 + 2 * Math.ceil((years - 5) / 5));
/** Integrated daily salary: 15 days of year-end bonus and 25% over vacations at least. */
export function integrated(daily, start, date) {
  const years = Math.floor(daysBetween(start, date) / 365.25) + 1;
  return round(daily * (1 + (15 + vacationDays(years) * 0.25) / 365));
}
export function payRow(e, { days, bonus = 0, other = 0, date, to }, cfg = PAY_DEFAULTS) {
  const p = { ...PAY_DEFAULTS, ...cfg };
  const base = round(e.daily * days); const gross = base + bonus;
  const monthDays = 30.4; const share = days / monthDays;
  const isrFull = isrTariff(gross, +date.slice(0, 4), share);
  const monthly = days ? (gross / days) * monthDays : 0;
  const subsidy = monthly / 100 <= p.subsidyLimit ? Math.min(isrFull, round(p.subsidy * 100 * Math.min(1, share))) : 0;
  const uma = p.uma * 100; const cap = 25 * uma;
  const sbc = round(Math.min(cap, Math.max(p.minWage * 100, e.sdi || integrated(e.daily, e.start, to || date))));
  const over = Math.max(0, sbc - 3 * uma); const min = e.daily <= p.minWage * 100 + 1;
  const pc = (v, rate) => (v * days * rate) / 100;
  // A minimum wage worker's own share is paid by the employer (art. 36 LSS), who also withholds no ISR.
  const worker = pc(over, 0.4) + pc(sbc, 0.25 + 0.375 + 0.625 + 1.125);
  const employer = pc(uma, 20.4) + pc(over, 1.1) + pc(sbc, 0.7 + 1.05 + 1.75 + 1 + Number(p.riskPremium));
  const ceav = sbc <= p.minWage * 100 + 1 ? 3.15 : CEAV.find(([top]) => sbc / uma <= top)[1];
  const imss = min ? 0 : round(worker);
  const isr = min && !bonus ? 0 : isrFull - subsidy;
  return { empId: e.id, days, bonus, other, gross, isr, subsidy, imss, sbc, pImss: round(employer + (min ? worker : 0)), pSar: round(pc(sbc, 2 + ceav)), pInfonavit: round(pc(sbc, 5)), net: gross - isr - imss - other };
}

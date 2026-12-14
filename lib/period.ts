import { PERIODS, PeriodId } from './shared';

const DAY = 86_400;

export function resolvePeriod(id: string | null, from?: string | null, to?: string | null) {
  const now = Math.floor(Date.now() / 1000);
  const d = new Date();
  const pid = (PERIODS.some((p) => p.id === id) || id === 'lastmonth' ? id : 'year') as PeriodId;

  switch (pid) {
    case 'month': {
      const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000;
      return { id: pid, label: d.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), from: start, to: now };
    }
    case 'lastmonth': {
      const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1) / 1000;
      const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000 - 1;
      const label = new Date(start * 1000).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      return { id: pid, label, from: start, to: end };
    }
    case 'week':
      return { id: pid, label: 'Last 7 days', from: now - 7 * DAY, to: now };
    case 'life':
      // Capped at two years to keep the report fast.
      return { id: pid, label: 'Lifetime (2 yrs)', from: now - 730 * DAY, to: now };
    case 'custom': {
      const f = from ? Math.floor(new Date(from).getTime() / 1000) : now - 30 * DAY;
      const t = to ? Math.floor(new Date(to).getTime() / 1000) + DAY - 1 : now;
      const fd = new Date(f * 1000).toISOString().slice(0, 10);
      const td = new Date(Math.min(t, now) * 1000).toISOString().slice(0, 10);
      return { id: pid, label: `${fd} → ${td}`, from: Math.max(f, now - 730 * DAY), to: Math.min(t, now) };
    }
    default: {
      const start = Date.UTC(d.getUTCFullYear(), 0, 1) / 1000;
      return { id: 'year' as PeriodId, label: `${d.getUTCFullYear()} Wrapped`, from: start, to: now };
    }
  }
}

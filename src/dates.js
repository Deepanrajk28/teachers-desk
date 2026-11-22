export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const pad = (n) => String(n).padStart(2, '0');
export const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysFromToday = (iso) => Math.round((fromIso(iso) - startOfDay()) / 86400000);
export const relLabel = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);

export const fmtTime = ({ h, m }) => `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;

// The reminder fires on the evening before the duty date.
export const reminderDate = (iso, { h, m }) => {
  const d = fromIso(iso);
  d.setDate(d.getDate() - 1);
  d.setHours(h, m, 0, 0);
  return d;
};

export const nextReminderLabel = (iso, times) => {
  const now = new Date();
  const fires = times.map((t) => ({ t, at: reminderDate(iso, t) })).filter((x) => x.at > now).sort((a, b) => a.at - b.at);
  if (!fires.length) return null;
  const { t, at } = fires[0];
  const sameDay = toIso(at) === toIso(now);
  return sameDay ? `Today at ${fmtTime(t)}` : `${DAYS[at.getDay()].slice(0, 3)} at ${fmtTime(t)}`;
};

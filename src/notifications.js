import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DAYS, MON, fromIso, reminderDate } from './dates';

const SAGE = '#8DB07A';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('duty', {
    name: 'Duty reminders',
    description: 'Evening and morning reminders for your duty days',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: SAGE,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

export async function ensurePermission() {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return !!req.granted;
}

export async function hasPermission() {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

const dayText = (iso) => {
  const d = fromIso(iso);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
};

// One place that decides how every reminder looks.
function content(kind, duty) {
  const where = duty && duty.floor ? duty.floor : '';
  const when = duty ? dayText(duty.iso) : '';
  const base = { sound: true, color: SAGE, data: { iso: duty && duty.iso } };
  if (kind === 'today') {
    return {
      ...base,
      title: where ? `Duty today · ${where}` : 'Duty today',
      subtitle: when,
      body: `${when}\nBe at your post on time. Have a calm day!`,
    };
  }
  return {
    ...base,
    title: where ? `Duty tomorrow · ${where}` : 'Duty tomorrow',
    subtitle: when,
    body: `${when}\nGet your things ready tonight, so the morning is easy.`,
  };
}

// Clears everything and schedules the evening-before reminders for every duty.
export async function rescheduleAll(duties, times, morning) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  for (const duty of duties) {
    for (const t of times) {
      const at = reminderDate(duty.iso, t);
      if (at <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: content('tomorrow', duty),
        trigger: { type: 'date', date: at, channelId: 'duty' },
      });
    }
    if (morning && morning.on) {
      const at = fromIso(duty.iso);
      at.setHours(morning.time.h, morning.time.m, 0, 0);
      if (at > now) {
        await Notifications.scheduleNotificationAsync({
          content: content('today', duty),
          trigger: { type: 'date', date: at, channelId: 'duty' },
        });
      }
    }
  }
}

export async function sendTest() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await Notifications.scheduleNotificationAsync({
    content: content('tomorrow', { iso, floor: 'Ground floor' }),
    trigger: { type: 'timeInterval', seconds: 5, channelId: 'duty' },
  });
}
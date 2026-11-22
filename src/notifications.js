import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DAYS, MON, fromIso, reminderDate } from './dates';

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
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 200, 250],
    lightColor: '#2BBE85',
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

// Clears everything and schedules the evening-before reminders for every duty.
export async function rescheduleAll(duties, times, morning) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  for (const duty of duties) {
    const d = fromIso(duty.iso);
    const body = `${DAYS[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} · ${duty.floor}`;
    for (const t of times) {
      const at = reminderDate(duty.iso, t);
      if (at <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Tomorrow you have duty', body, sound: true },
        trigger: { type: 'date', date: at, channelId: 'duty' },
      });
    }
    if (morning && morning.on) {
      const at = fromIso(duty.iso);
      at.setHours(morning.time.h, morning.time.m, 0, 0);
      if (at > now) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'You have duty today', body, sound: true },
          trigger: { type: 'date', date: at, channelId: 'duty' },
        });
      }
    }
  }
}

export async function sendTest() {
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Tomorrow you have duty', body: 'This is how your reminder will look.', sound: true },
    trigger: { type: 'timeInterval', seconds: 5, channelId: 'duty' },
  });
}

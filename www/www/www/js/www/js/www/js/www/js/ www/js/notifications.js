
import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";

const CHANNEL_ID = "rex-learning";

const DAILY_NOTIFICATIONS = [
  {
    title: "معلومة محاسبية",
    body: "الأصول = الالتزامات + حقوق الملكية."
  },
  {
    title: "تحدي محاسبي",
    body: "هل تستطيع التمييز بين المصروف والأصل؟"
  },
  {
    title: "مصطلح اليوم",
    body: "دفتر الأستاذ يجمع الحركات الخاصة بكل حساب."
  },
  {
    title: "مستقبلك المهني",
    body: "المحاسب الناجح يجمع بين المعرفة المالية والمهارات التقنية."
  },
  {
    title: "المحاسبة والذكاء الاصطناعي",
    body: "يمكن للذكاء الاصطناعي المساعدة في تحليل البيانات المالية."
  }
];

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomTime() {
  const hour = 9 + Math.floor(Math.random() * 12);
  const minute = Math.floor(Math.random() * 60);

  return { hour, minute };
}

function nextDate(hour, minute) {
  const date = new Date();

  date.setHours(hour, minute, 0, 0);

  if (date.getTime() <= Date.now()) {
    date.setDate(date.getDate() + 1);
  }

  return date;
}

async function prepareChannel() {
  if (Capacitor.getPlatform() !== "android") return;

  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "التعلم المحاسبي",
      description: "إشعارات REX Accounting التعليمية",
      importance: 3
    });
  } catch (error) {
    console.warn("REX notification channel:", error);
  }
}

export async function requestNotificationPermission() {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  const permission =
    await LocalNotifications.checkPermissions();

  if (permission.display === "granted") {
    return true;
  }

  const result =
    await LocalNotifications.requestPermissions();

  return result.display === "granted";
}

export async function scheduleDailyNotifications() {
  if (!Capacitor.isNativePlatform()) return;

  const granted = await requestNotificationPermission();

  if (!granted) return;

  await prepareChannel();

  const notifications = [
    {
      id: 1001,
      ...randomItem(DAILY_NOTIFICATIONS),
      schedule: {
        at: nextDate(9, 0)
      },
      channelId: CHANNEL_ID
    },
    {
      id: 1002,
      ...randomItem(DAILY_NOTIFICATIONS),
      schedule: {
        at: nextDate(19, 0)
      },
      channelId: CHANNEL_ID
    }
  ];

  await LocalNotifications.cancel({
    notifications: [
      { id: 1001 },
      { id: 1002 }
    ]
  });

  await LocalNotifications.schedule({
    notifications
  });
}

export async function scheduleRandomNotifications() {
  if (!Capacitor.isNativePlatform()) return;

  const granted = await requestNotificationPermission();

  if (!granted) return;

  await prepareChannel();

  const notifications = [];

  const randomCount = 2 + Math.floor(Math.random() * 3);

  for (let index = 0; index < randomCount; index++) {
    const time = randomTime();
    const content = randomItem(DAILY_NOTIFICATIONS);

    notifications.push({
      id: 2000 + index,
      title: content.title,
      body: content.body,
      schedule: {
        at: nextDate(time.hour, time.minute)
      },
      channelId: CHANNEL_ID
    });
  }

  await LocalNotifications.cancel({
    notifications: [
      { id: 2000 },
      { id: 2001 },
      { id: 2002 },
      { id: 2003 },
      { id: 2004 }
    ]
  });

  await LocalNotifications.schedule({
    notifications
  });
}

export async function cancelLearningNotifications() {
  if (!Capacitor.isNativePlatform()) return;

  const ids = [
    1001, 1002,
    2000, 2001, 2002, 2003, 2004
  ];

  await LocalNotifications.cancel({
    notifications: ids.map(id => ({ id }))
  });
}

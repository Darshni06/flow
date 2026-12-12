const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
admin.initializeApp();

const TZ = 'Asia/Kolkata'; // change if your school is in another time zone
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// Runs every minute. If a Pending slot starts in exactly "remindMins" minutes, push it to the user's devices.
exports.sendReminders = onSchedule({ schedule: 'every 1 minutes', timeZone: TZ }, async () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value])
  );
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  const nowMin = Number(parts.hour) * 60 + Number(parts.minute);
  const db = admin.firestore();

  const users = await db.collection('users').get();
  for (const u of users.docs) {
    const { tokens = [], remindMins = 10 } = u.data();
    if (!tokens.length) continue;
    const day = await db.doc(`schedules/${u.id}/days/${today}`).get();
    if (!day.exists) continue;
    const due = (day.data().slots || []).filter(
      (s) => s.activity && s.status === 'Pending' && toMin(s.start) - nowMin === remindMins
    );
    for (const s of due) {
      const res = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: s.activity, body: `Starts at ${s.start} (in ${remindMins} min)` },
        webpush: { fcmOptions: { link: '/' } },
      });
      const bad = tokens.filter((_, i) =>
        !res.responses[i].success && /not-registered|invalid-registration/.test(res.responses[i].error?.code || '')
      );
      if (bad.length) await u.ref.update({ tokens: admin.firestore.FieldValue.arrayRemove(...bad) });
    }
  }
});

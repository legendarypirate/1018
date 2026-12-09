function getAdmin() {
  try {
    return require("firebase-admin");
  } catch (err) {
    console.warn("FCM skipped: install firebase-admin (`npm i firebase-admin`)");
    return null;
  }
}

let initialized = false;

function init() {
  const admin = getAdmin();
  if (!admin) return null;
  if (initialized || admin.apps.length) {
    initialized = true;
    return admin;
  }

  try {
    const fs = require("fs");
    const path = require("path");
    const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
    const filePath =
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      path.join(__dirname, "../config/firebase-service-account.json");

    if (jsonEnv) {
      admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(jsonEnv)),
      });
    } else if (fs.existsSync(filePath)) {
      const cred = JSON.parse(fs.readFileSync(filePath, "utf8"));
      admin.initializeApp({ credential: admin.credential.cert(cred) });
    } else {
      console.warn(
        "FCM skipped: add delivery/app/config/firebase-service-account.json or FIREBASE_SERVICE_ACCOUNT"
      );
      return null;
    }
    initialized = true;
    return admin;
  } catch (err) {
    console.error("FCM init failed:", err.message);
    return null;
  }
}

async function sendToTokens(tokens, { title, body, data } = {}) {
  const admin = init();
  if (!admin) return;

  const list = [...new Set((tokens || []).filter(Boolean))];
  if (!list.length) return;

  const payloadData = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    payloadData[key] = String(value ?? "");
  });

  try {
    const result = await admin.messaging().sendEachForMulticast({
      tokens: list,
      notification: { title, body },
      data: payloadData,
      android: {
        priority: "high",
        notification: {
          sound: "default",
        },
      },
      apns: {
        headers: { "apns-priority": "10" },
        payload: {
          aps: {
            sound: "default",
            badge: 1,
          },
        },
      },
    });
    console.log(`FCM sent: ${result.successCount} ok, ${result.failureCount} fail`);
  } catch (err) {
    console.error("FCM send failed:", err.message);
  }
}

async function notifyDriver(db, driverId, payload) {
  if (!driverId) return;
  const driver = await db.users.findByPk(driverId, {
    attributes: ["id", "username", "fcm_token"],
  });
  if (!driver?.fcm_token) return;
  await sendToTokens([driver.fcm_token], payload);
}

async function notifyAdmins(db, payload) {
  const admins = await db.users.findAll({
    where: { role_id: 1 },
    attributes: ["fcm_token"],
  });
  await sendToTokens(
    admins.map((admin) => admin.fcm_token),
    payload
  );
}

async function statusLabel(db, statusId) {
  const row = await db.statuses.findByPk(statusId);
  return row?.status || String(statusId);
}

module.exports = {
  sendToTokens,
  notifyDriver,
  notifyAdmins,
  statusLabel,
};

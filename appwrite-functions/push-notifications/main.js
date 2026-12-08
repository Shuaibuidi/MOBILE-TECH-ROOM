import admin from "firebase-admin";
import crypto from "node:crypto";

let firebaseReady = false;

function getFirebase() {
  if (!firebaseReady) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON.");
    const account = JSON.parse(raw);
    if (!admin.apps.length) {
      admin.initializeApp({ credential: admin.credential.cert(account) });
    }
    firebaseReady = true;
  }
  return { auth: admin.auth(), db: admin.firestore(), messaging: admin.messaging() };
}

function headers() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8"
  };
}

function json(res, body, status = 200) {
  return res.json(body, status, headers());
}

function bearer(req) {
  const value = req.headers?.authorization || req.headers?.Authorization || "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}

function tokenId(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export default async ({ req, res, error, log }) => {
  if (req.method === "OPTIONS") return res.text("", 204, headers());
  if (req.method !== "POST") return json(res, { success: false, error: "Use POST." }, 405);

  try {
    const idToken = bearer(req);
    if (!idToken) return json(res, { success: false, error: "Please sign in first." }, 401);

    const { auth, db, messaging } = getFirebase();
    let decoded;
    try {
      decoded = await auth.verifyIdToken(idToken);
    } catch {
      return json(res, { success: false, error: "Your sign-in has expired. Please sign in again." }, 401);
    }

    const body = req.bodyJson || {};
    const action = String(body.action || "");
    const userRef = db.collection("users").doc(decoded.uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return json(res, { success: false, error: "Account profile not found." }, 403);
    const user = userSnap.data() || {};

    if (action === "register-token") {
      if (user.status !== "approved" || !["admin", "instructor", "student"].includes(user.role)) {
        return json(res, { success: false, error: "Only approved accounts can register a device." }, 403);
      }
      const fcmToken = String(body.token || "").trim();
      const platform = String(body.platform || "android").slice(0, 20);
      if (fcmToken.length < 40 || fcmToken.length > 4096) {
        return json(res, { success: false, error: "The device token is invalid." }, 400);
      }
      await db.collection("deviceTokens").doc(decoded.uid).collection("tokens").doc(tokenId(fcmToken)).set({
        token: fcmToken,
        platform,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      return json(res, { success: true });
    }

    if (action === "unregister-token") {
      const fcmToken = String(body.token || "").trim();
      if (!fcmToken) return json(res, { success: false, error: "Device token is required." }, 400);
      await db.collection("deviceTokens").doc(decoded.uid).collection("tokens").doc(tokenId(fcmToken)).delete();
      return json(res, { success: true });
    }

    if (action === "send-to-user") {
      if (user.status !== "approved" || user.role !== "admin") {
        return json(res, { success: false, error: "Only an approved administrator can send push notifications." }, 403);
      }
      const recipientUid = String(body.recipientUid || "").trim();
      const title = String(body.title || "Mobile Tech Room").trim().slice(0, 120);
      const message = String(body.message || "").trim().slice(0, 500);
      const type = String(body.type || "info").slice(0, 40);
      const courseId = String(body.courseId || "").slice(0, 150);
      if (!recipientUid || !title || !message || recipientUid.includes("/")) {
        return json(res, { success: false, error: "Recipient, title and message are required." }, 400);
      }

      const recipientSnap = await db.collection("users").doc(recipientUid).get();
      if (!recipientSnap.exists || recipientSnap.data()?.status !== "approved") {
        return json(res, { success: false, error: "The recipient is not an approved account." }, 404);
      }

      const tokenSnap = await db.collection("deviceTokens").doc(recipientUid).collection("tokens").get();
      const tokens = tokenSnap.docs.map(item => ({ id: item.id, token: item.data()?.token })).filter(item => typeof item.token === "string" && item.token.length > 0);
      if (!tokens.length) return json(res, { success: true, sent: 0, message: "No registered Android device for this user yet." });

      let sent = 0;
      for (let start = 0; start < tokens.length; start += 500) {
        const batch = tokens.slice(start, start + 500);
        const result = await messaging.sendEachForMulticast({
          tokens: batch.map(item => item.token),
          notification: { title, body: message },
          data: { type, courseId, notification: "1" },
          android: { priority: "high", notification: { channelId: "mtr_updates", sound: "default" } }
        });
        sent += result.successCount;
        const cleanup = [];
        result.responses.forEach((response, index) => {
          const code = response.error?.code || "";
          if (!response.success && (code.includes("registration-token-not-registered") || code.includes("invalid-registration-token"))) {
            cleanup.push(db.collection("deviceTokens").doc(recipientUid).collection("tokens").doc(batch[index].id).delete());
          }
        });
        if (cleanup.length) await Promise.all(cleanup);
      }
      return json(res, { success: true, sent });
    }

    return json(res, { success: false, error: "Unknown push action." }, 400);
  } catch (e) {
    error(e?.stack || String(e));
    log("Push notification request failed.");
    return json(res, { success: false, error: "The push notification service encountered an error." }, 500);
  }
};

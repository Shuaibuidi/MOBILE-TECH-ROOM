import { createApp } from "npm:firebase-admin@13.4.0/app";
import { getAuth } from "npm:firebase-admin@13.4.0/auth";
import { getFirestore } from "npm:firebase-admin@13.4.0/firestore";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const serviceAccountText = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
if (!serviceAccountText) {
  console.error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
}
let firebaseApp;
if (serviceAccountText) {
  try {
    const serviceAccount = JSON.parse(serviceAccountText);
    firebaseApp = createApp({
      credential: (await import("npm:firebase-admin@13.4.0/app")).cert(serviceAccount),
      projectId: "mobile-tech-room",
    });
  } catch (error) {
    console.error("Firebase Admin initialization failed:", error);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "POST requests only." }, 405);
  if (!firebaseApp) return reply({ error: "Secure deletion service is not configured yet." }, 503);

  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return reply({ error: "Please sign in again." }, 401);

    const auth = getAuth(firebaseApp);
    const db = getFirestore(firebaseApp);
    let caller;
    try {
      caller = await auth.verifyIdToken(token);
    } catch {
      return reply({ error: "Your login session could not be verified. Please sign in again." }, 401);
    }

    const callerRef = db.collection("users").doc(caller.uid);
    const callerSnapshot = await callerRef.get();
    const callerProfile = callerSnapshot.data();
    if (!callerSnapshot.exists || callerProfile?.role !== "admin" || callerProfile?.status !== "approved") {
      return reply({ error: "Only an approved administrator can delete student accounts." }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const studentId = typeof body.studentId === "string" ? body.studentId.trim() : "";
    if (!studentId || studentId.length > 128) return reply({ error: "A valid student account is required." }, 400);
    if (studentId === caller.uid) return reply({ error: "You cannot delete your own administrator account." }, 400);

    const studentRef = db.collection("users").doc(studentId);
    const studentSnapshot = await studentRef.get();
    if (!studentSnapshot.exists || studentSnapshot.data()?.role !== "student") {
      return reply({ error: "This student account was not found. Only student accounts can be deleted." }, 404);
    }

    // Remove the Firebase Authentication account first so the student can no longer sign in.
    try {
      await auth.deleteUser(studentId);
    } catch (error) {
      if ((error as { code?: string })?.code !== "auth/user-not-found") throw error;
    }

    // Recursively remove the profile and its enrollments/progress/support subcollections.
    await db.recursiveDelete(studentRef);

    return reply({ success: true });
  } catch (error) {
    console.error("Permanent student deletion failed:", error);
    return reply({ error: "Deletion could not be completed. Please try again or contact support." }, 500);
  }
});

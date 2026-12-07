# Secure permanent student deletion setup

The Delete Student button is intentionally backed by a server function. Do not remove this server-side check or expose a Firebase service-account key in `index.html`.

## Required one-time setup

1. In Firebase Console, open the `mobile-tech-room` project.
2. Open **Project settings → Service accounts → Generate new private key**. Save the downloaded JSON file privately. Never commit it to GitHub or send it in chat.
3. In the Supabase project `uikexwoduxluqxxowcdc`, add an Edge Function secret named `FIREBASE_SERVICE_ACCOUNT_JSON` and paste the complete JSON file contents as its value.
4. Deploy the `delete-student` Edge Function from this repository using the Supabase CLI:
   `supabase functions deploy delete-student --project-ref uikexwoduxluqxxowcdc --no-verify-jwt`

The function verifies the caller's Firebase ID token and approved admin role on the server. It accepts only a target whose Firestore profile role is `student`, deletes that student's Firebase Authentication account, then recursively deletes their Firestore profile and subcollections.

## Important

- Keep the service-account JSON private.
- The function returns an error until the secret is configured and the function is deployed.
- Test with a temporary student account before deleting a real student's account.
- Permanent deletion cannot be undone.

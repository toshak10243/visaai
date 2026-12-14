# Configure real Google login

The backend implementation includes verified Google identity handling, subject-based login, cookie-bound state/S256 PKCE, secure linking and signup-completion gates. Actual Google sign-in is **LIVE VERIFICATION PENDING** until these steps are completed with an authorized account.

1. Open Google Cloud Console and select/create the application's project. Configure Google Auth Platform branding and audience. Use the appropriate external testing audience while developing and add your authorized test Google account.
2. Create an **OAuth client ID → Web application**. For the server redirect flow the exact authorized redirect URI is:

   `http://localhost:4000/api/v1/auth/google/callback`

   If configuring authorized JavaScript origins for this app, use `http://localhost:3000`. Do not put `/auth/callback` or a frontend route into the backend callback field; do not mix `127.0.0.1` and `localhost`.
3. Configure the basic identity/email/profile access needed by the login flow. No Gmail/inbox API, Drive API, AI provider or paid SMS service is needed for Google sign-in.
4. In **`backend/.env`**, fill these local values without posting secrets in chat or committing them:

   ```dotenv
   GOOGLE_CLIENT_ID=your_actual_web_client_id
   GOOGLE_CLIENT_SECRET=your_actual_web_client_secret
   GOOGLE_CALLBACK_URL=http://localhost:4000/api/v1/auth/google/callback
   FRONTEND_URL=http://localhost:3000
   ```

   Frontend API base remains `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`. Google client secret belongs exclusively on the backend. Restart the backend after changing environment settings.
5. **Existing local account:** sign in with its password, open `/settings/security`, and use **Link Google securely** with the current password. Finish Google's confirmation within five minutes. Matching email by itself intentionally does not sign in or link an existing local account.
6. **New Google identity:** use Continue with Google. Complete the account details and mandatory Terms/Privacy acceptance at `/settings/security` before entering business modules. Email verification from Google does not verify the phone. Marketing consent is optional.
7. Verify actual success, cancellation, expired/mismatched state, account-link collision, session restoration, new-account completion and sign-out using authorized test identities. Never report these live tests as passed merely because unit tests or a mocked callback passed.
8. For production, configure the real HTTPS callback/origin, approved operator/legal pages and policy versions, correct audience/publication settings and any Google-required verification. **Public production signup remains blocked while policies are drafts.** Never enable approval flags as a substitute for client/legal approval.

Primary references: [Google web-server OAuth documentation](https://developers.google.com/identity/protocols/oauth2/web-server), [Google OpenID Connect setup](https://developers.google.com/identity/openid-connect/openid-connect), [Google OAuth policies](https://developers.google.com/identity/protocols/oauth2/policies). Current Console labels can change; exact registered redirect matching remains essential.

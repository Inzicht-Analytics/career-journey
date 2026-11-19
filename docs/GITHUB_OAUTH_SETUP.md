# GitHub OAuth sign-in setup — Career Journey

GitHub sign-in is an additional sign-in option. Email magic-link sign-in remains available. Use the **Career Journey** Supabase project only; do not modify Feno.

## Configuration

1. In [Supabase → Authentication → Sign In / Providers](https://supabase.com/dashboard/project/duujovqubfxidurbtnrj/auth/providers), expand **GitHub**. The provider must be enabled with a GitHub OAuth App Client ID and Client Secret.
2. In GitHub (signed into the account that owns the OAuth App), open **Settings → Developer settings → OAuth Apps → New OAuth App**: https://github.com/settings/developers. Register a dedicated app named **Career Journey (Preview)**.
3. Set **Homepage URL** to the stable Vercel Preview branch alias:
   `https://career-journey-git-feat-opportunity-ca-53725c-inzicht-analytics.vercel.app`
4. Set **Authorization callback URL** to the **Supabase callback** (not the Vercel domain):
   `https://duujovqubfxidurbtnrj.supabase.co/auth/v1/callback`
5. Leave **Enable Device Flow** off. Register the app. Copy the Client ID and generate a Client Secret.
6. Enter both GitHub OAuth values **directly in the Supabase dashboard** under the GitHub provider and enable/save it. Never send the Client Secret in chat, commit it to GitHub, or add it to `VITE_` variables on Vercel.
7. In [Supabase → Authentication → URL Configuration](https://supabase.com/dashboard/project/duujovqubfxidurbtnrj/auth/url-configuration), keep the existing Preview branch domain in the allowed **Redirect URLs**. The app calls `signInWithOAuth({ provider: 'github', options: { redirectTo: window.location.origin } })`.
8. Open the **stable, allowlisted Preview branch alias from step 3**, not a deployment-specific Vercel URL, in a normal browser tab. Select **Continue with GitHub** and authorize on GitHub. You should return to the same Preview URL and see **Sign out**, the responsive navigation, and **Discover jobs**. If using a deployment-specific URL instead, that *exact* origin must first be allowlisted in Supabase Redirect URLs.

## Existing account and data

The app stores every opportunity under the authenticated Supabase `user.id`, protected by RLS. Supabase normally links OAuth identities automatically only when GitHub returns the same **verified email** as the existing email login. If the email differs, the GitHub account can have a **different Supabase user ID** and an empty shortlist. Your old records remain in the original user's account; they are not automatically moved.

If you see an unexpectedly empty workspace after signing in with GitHub, **do not recreate or migrate records**. Check the GitHub account's verified email and Supabase Authentication → Users / user identities first. Arrange a safe link or controlled migration after identity verification if needed.

Do not request elevated GitHub `repo` scopes for sign-in. This feature does not read repositories or request repository authorization.

## Release gate

Do not merge this PR to `main` until CI passes, CodeRabbit has reviewed all changed code, actionable findings are resolved, the updated `sync-employer-jobs` Edge Function is deployed and its import behaviour verified, and the allowlisted Preview OAuth sign-in, persistence and job discovery flows are tested. Obtain explicit owner approval before merge. Authentication secrets must stay in Supabase's provider settings.

Sources: [Supabase GitHub OAuth setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [Supabase OAuth JS reference](https://supabase.com/docs/reference/javascript/auth-signinwithoauth), [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking).

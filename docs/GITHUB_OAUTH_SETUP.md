# GitHub OAuth sign-in setup — Career Journey

GitHub sign-in is an additional sign-in option. Email magic-link sign-in remains available. Use the **Career Journey** Supabase project only; do not modify Feno.

## Configuration

1. In [Supabase → Authentication → Sign In / Providers](https://supabase.com/dashboard/project/duujovqubfxidurbtnrj/auth/providers), expand **GitHub**. The provider must be enabled with a GitHub OAuth App Client ID and Client Secret.
2. In GitHub (signed into the account that owns the OAuth App), open **Settings → Developer settings → OAuth Apps → New OAuth App**: https://github.com/settings/developers. Register a dedicated app for Career Journey.
3. Set **Homepage URL** to the production address:
   `https://career-journey-two.vercel.app`
4. Set **Authorization callback URL** to the **Supabase callback** (not the Vercel domain):
   `https://duujovqubfxidurbtnrj.supabase.co/auth/v1/callback`
5. Leave **Enable Device Flow** off. Register the app. Copy the Client ID and generate a Client Secret.
6. Enter both GitHub OAuth values **directly in the Supabase dashboard** under the GitHub provider and enable/save it. Never send the Client Secret in chat, commit it to GitHub, or add it to `VITE_` variables on Vercel.
7. In [Supabase → Authentication → URL Configuration](https://supabase.com/dashboard/project/duujovqubfxidurbtnrj/auth/url-configuration), add every address people sign in from to the allowed **Redirect URLs**: the production address, and any local or preview address you test with. The app calls `signInWithOAuth({ provider: 'github', options: { redirectTo: window.location.origin } })`.
8. Open the app at an allowed address in a normal browser tab. Select **Continue with GitHub** and authorize on GitHub. You should return to the same address and see **Sign out** and **Discover jobs**. A deployment-specific Vercel URL works only if that *exact* origin is in Redirect URLs.

## Existing account and data

The app stores every opportunity under the authenticated Supabase `user.id`, protected by RLS. Supabase normally links OAuth identities automatically only when GitHub returns the same **verified email** as the existing email login. If the email differs, the GitHub account can have a **different Supabase user ID** and an empty shortlist. Your old records remain in the original user's account; they are not automatically moved.

If you see an unexpectedly empty workspace after signing in with GitHub, **do not recreate or migrate records**. Check the GitHub account's verified email and Supabase Authentication → Users / user identities first. Arrange a safe link or controlled migration after identity verification if needed.

Do not request elevated GitHub `repo` scopes for sign-in. This feature does not read repositories or request repository authorization.

## Keep secrets in Supabase

The GitHub Client Secret belongs only in Supabase's provider settings. If it is ever exposed, generate a new one in GitHub and replace it there.

Sources: [Supabase GitHub OAuth setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [Supabase OAuth JS reference](https://supabase.com/docs/reference/javascript/auth-signinwithoauth), [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking).

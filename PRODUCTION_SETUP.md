# Production setup

Updated 2026-10-02. Next.js and eslint-config-next are pinned to stable `16.3.8`.

## Multi-store rollout

1. Deploy `snazzl-convex` first. Verify the new store indexes are ready, `staffAccounts:partnerWorkspace` and `staffAccounts:deactivateBranch` are available, and the signed Clerk `user.deleted` webhook reaches `/clerkWebhook`.
2. Deploy `snazzl-shop` and check that an existing single-store login opens its dashboard. Release the partner mobile update before onboarding owners so they see the web dashboard link.
3. Deploy `snazzl-admin-webapp` last. Confirm Create Store offers both types, then check that an owner can manage branches on the web.

If a web release goes out early, single stores still use `brandStores:getCurrentBrandStore` and `partnerShop:ready`. Admin only offers multi-store creation when the existing staff list reports support. Keep the backend in place when rolling back a client after owners have been created.

## Local and Vercel environment

`.env.local` is configured for production and ignored by Git. Fill `CLERK_SECRET_KEY` locally with the Clerk Production secret, then copy the variables into this app's Vercel project under Production. If a Vercel Preview deployment is used for the real production test, explicitly configure the same values in Preview too. Redeploy after changing Vercel variables.

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuc25henpsLnNob3Ak
CLERK_SECRET_KEY=
NEXT_PUBLIC_CONVEX_URL=https://enchanted-guineapig-972.convex.cloud
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
```

Never copy the mobile `EXPO_PUBLIC_` variable names into these Next.js apps. Use the `NEXT_PUBLIC_` names above. Never prefix the Clerk secret with `NEXT_PUBLIC_`.

The customer and driver production-preview apps, admin, and shop must use the same Clerk Production instance and Convex Production deployment. Live login, role access, and the real order flow still require verification after deployment. Verify the deployed domains are compatible with the Clerk Production instance; setting keys alone does not configure domains.

## Product media

The shop uses `media:createProductUpload` and `media:finishProductUpload` in Convex. Deploy the updated Convex backend to enable direct product uploads: the browser PUTs the image into `snazzl-products`, then Convex verifies ownership, type and size using only the first 12 bytes. New uploads do not use private staging or a second copy. Old pending staged uploads remain supported during rollout.

In `snazzl-products` → Settings → CORS Policy, allow `https://partner.snazzl.shop`, method `PUT`, and headers `Content-Type` and `Content-Length`. Keep existing rules. No new environment keys or frontend rebuild are required for the upload destination change; retry uploads after deploying Convex to get new signed URLs.

Product images are publicly readable through Bunny using `R2_PUBLIC_BASE_URL` (`https://media.snazzl.shop`). Only uploads need signatures. Files become publicly readable when uploaded, so only public product media belongs here. Try-ons remain in the private bucket. No R2 credentials belong in this website.

The unused `NEXT_PUBLIC_OPENAI_API_KEY` entry was removed from `.env.local`. AI provider credentials belong in Convex.

## Partner reporting rollout

The partner website and the main Snazzl Convex backend are released separately.
Deploy the backend first. From the matching backend checkout, start the
idempotent historical migration with
`bunx convex run --prod partnerShop:backfill '{"cursor":null}'`.
It schedules subsequent batches and records completion in
`partnerIndexState`. Check that its row has `complete: true` before releasing
the frontend. Re-running from the beginning safely skips indexed orders.
New checkout, status, pickup, delivery and customer deletion transactions
maintain the store projections as part of the original write.

The website uses the existing production environment variables. Verify with a
shop account that its Orders and Products contain only its own records and that
Overview and Earnings show the same delivered merchandise sales for the same
IST period. Packing labels and merchandise receipts are generated from the
selected order. Refund amounts, bank settlements and tax invoices require
records beyond the current order schema.

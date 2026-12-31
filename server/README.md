# API
Optional. The site works without it.

1. `cd server && npx wrangler login`
2. `npx wrangler d1 create web`, put the id in `wrangler.toml`, then `npx wrangler d1 execute web --remote --file schema.sql`
3. Fill `[vars]` in `wrangler.toml`
4. `npx wrangler secret put SESSION_KEY` (any long random text); for payments also `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_HOOK_SECRET` (same text as in Razorpay's webhook settings; webhook address `/hook`, event `payment.captured`) and `ADMIN_KEY`
5. `npx wrangler deploy`, then put the address in `API_URL` in `src/config.ts`

Scores are reported by the browser, so a determined person can fake one. Do not attach prizes to the board as it is.
Test: `node server/test.mjs`

Price test results: `curl -H "Authorization: Bearer <ADMIN_KEY>" <address>/report`

# Raise Up Entertainment website

Production: https://raiseupentertainmentllc.com

The repository root is published through GitHub Pages. The custom `.github/workflows/static.yml` workflow runs `node --test tests/*.test.cjs` before deployment. Inspect the workflow result and the live files after each change; a completed build or an HTTP 200 response does not prove a completed customer purchase.

## Catalog and previews

`scripts/catalog.js` lists 20 beats and their full-length watermarked previews. Standard licenses and Pick Any 3 bundles use the Payment Links in `scripts/app.js`. Exclusive licenses are inquiries and require availability review and a signed agreement before payment.

The public previews are not the private purchased masters. The `build_previews.py` script and `docs/preview-manifest.json` document an older 30-second excerpt workflow; do not use them to overwrite the current full-length previews. Keep private masters outside this public repository. Update the relevant script or asset cache version when publishing replacements.

`scripts/packs-catalog.js`, `pack-previews.js`, and `pack-inventory.js` define sound-pack prices, preview paths, and dated source counts. A source-folder count is not a tested customer download or proof of redistribution permission. Match every active price and product to the delivery whitelist. The custom pack builder requests review by email; the fixed pack offers use their own checkout links.

## Customer payment and delivery paths

- Beats and sound packs: Stripe-hosted Payment Links, followed by the separate hourly Beat and Sound Pack Delivery task. That task verifies paid status and exact product/price/link mappings before using the business mailbox. Its enabled flag does not establish a successful run. Read the latest result and reconcile paid orders with delivered email, license, and files.
- Apparel: Buy Now links on `apparel.html` lead to `raiseupapparel.printful.me`. Printful Quick Stores handles customer checkout, production, and shipping. Quick Store payouts require the owner's Printful tax/legal and Stripe onboarding. A working legacy API-store connection does not verify Quick Store payouts or fulfillment.
- Contact: `contact.html` contains the inquiry form and exclusive-beat prefill. The FormSubmit endpoint is activated for `raiseupentllc@gmail.com`. Owner-only exclusive and studio setup submissions were received in that mailbox with the expected fields and customer Reply-To. Contact navigation, per-beat exclusive requests, and custom bundle inquiries open the form. Unit tests validate payloads and routing; actual inbox receipt remains a separate operational check.

The public `api/stripe-webhook.example.js` file is an example, not evidence that a production fulfillment webhook is deployed. Payment redirects and client references are never payment authorization.

Quick Store references:
- https://help.printful.com/hc/en-us/articles/50265789222801-How-is-Quick-Stores-billing-different-from-usual-Printful-billing-e-g-Shopify-billing
- https://help.printful.com/hc/en-us/articles/50265737106193-How-does-shipping-for-Quick-Stores-work
- https://help.printful.com/hc/en-us/articles/50265765622417-How-do-I-get-paid-with-Quick-Stores

## Analytics and owner dashboard

Owner dashboard: https://raise-up-owner-insights.gsantiago0829.chatgpt.site

Dashboard project: `appgprj_6af3cf561a5c81918405f3ac1cc95704`
Event service project: `appgprj_6af3cf8e9b0881918e5fac1ba60dfbf3`

These are separate Sites projects with their own source, access controls, deployment history, and runtime secrets. Do not add secrets to this public repository. Verify owner-only dashboard access and signed payment-event handling against the current production service before relying on its sales totals.

`scripts/analytics.js` sends optional, consented browsing activity. Full-length beat percentages use the loaded audio duration; listening time excludes seeks and pauses. Checkout clicks and success-page views are not completed sales.

Staff can open `?analytics_exclude=1` to exclude their browser and restore the choice at `privacy.html`. Verification traffic uses `?analytics_test=1`. Optional analytics stays off until consent and respects browser privacy signals.

## Validation before promotion

Run `node --test tests/*.test.cjs` and inspect the production deployment. Confirm the actual contact recipient, the Stripe account that owns the current links, successful paid-order checks, delivery content and download access, and the current Quick Store's payout/order settings. Preserve the paid-only gates and duplicate prevention. Use owner-approved no-charge tests; do not place paid test orders or mark test transactions as sales.

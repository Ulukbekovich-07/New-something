# NORVEN full-stack checklist
- [x] Responsive campaign, navigation and category grid
- [x] Product API, search, size selection and persistent shopping bag
- [x] Guest checkout, server validation and authoritative pricing
- [x] SQLite orders, transactional stock updates and duplicate protection
- [x] Error feedback, confirmation and guest order history
- [x] Desktop and mobile tests, preview and source package

Launch dependencies include verified merchandise and prices, payment processing, shipping and tax rules, customer policies, production hosting, monitoring and backups.

## Run locally
Use Node.js 24. Run `node backend/server.mjs` from the extracted folder and open http://localhost:3000. SQLite is created on first run. Only enter fictional details. Guest order history depends on a browser cookie.

## Expanded shop
- [x] 52 distinct product pages with photos, 7 category pages and a saved list
- [x] Search, size filtering, price sorting and related items
- [x] Mobile and desktop navigation and demo order tests
- [x] Mock payment confirmation and expired stock release tests
- [ ] Verify Stripe test payments and refunds with a merchant account
- [ ] Replace sample inventory, sizes, prices and images with verified merchandise
- [ ] Configure tax, fulfillment, returns, privacy, abuse protection and production monitoring
- [ ] Deploy to a persistent HTTPS host and validate live payments

## Payment setup
Default mode records demo orders only. For Stripe testing set STRIPE_SECRET_KEY in server secrets to a test key, STORE_URL to the HTTPS origin without trailing slash and DB to a separate persistent SQLite file. Restart Node. Never include keys in frontend files or the zip. Use separate databases for preview, test and live sales. The server supports PORT and defaults to 3000.

Checkout assumes USD, US addresses, cards and included delivery. Shipping details stay in Stripe. The server reserves inventory, polls Stripe for paid or expired sessions and restores expired reservations. Keep one server running with durable storage. Monitor pending reservations and reconcile failed session creation manually if retries fail. Fulfill only verified paid sessions from the Stripe dashboard. Automated fulfillment, refunds, tax calculation and merchant administration are not included.

Run node backend/test.mjs to test the payment adapter offline. The test uses a mock provider and an in-memory database.

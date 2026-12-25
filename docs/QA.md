# Verification

Use a separate local database. The browser suite creates accounts, products and orders or guides when exercising those features. Never point it at live data.

```powershell
Set-Location backend
mvn test
mvn package
Set-Location ../frontend
npm.cmd ci
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run e2e
```

For an installed Chrome browser set CHROME_CHANNEL=chrome. Default browser tests use localhost:5173. Set DEMO_PASSWORD for the demo dashboard test. Set QA_ADMIN_PASSWORD for a dedicated admin fixture. For isolated browser tests, set ISOLATED_E2E=1 and API_PROXY=http://127.0.0.1:8083 in the test shell. Start the API separately with SERVER_PORT=8083 and WEB_URL=http://localhost:5178. The test runner starts Vite on port 5178.

Python checks and model installation are described in AI_INTEGRATION.md. For MySQL testing use a disposable schema as described in DATABASE.md.

## Local results

- Spring Boot Maven package succeeded on JDK 21 targeting Java 17. Six JUnit tests passed on H2 and again on MySQL 8.0.44, including competing reservations for one unit, duplicate captured webhooks, seller processing, token rotation and revocation, isolation of plant records and invalid uploads. A dedicated local MySQL instance replaced Testcontainers because the Docker daemon was unavailable.
- Frontend production build, ESLint and two Vitest checks passed. Vite warned about a large bundle and an optimisation comment in Zod. Recharts loads separately.
- Chrome passed registration, plant creation, watering, editing, symptom analysis, deletion, listing creation, shopping, address creation, logout and cart persistence after login on MySQL. Public width checks passed at 360, 390, 768, 1024, 1440 and 1920. The demo dashboard test passed on both roles at 360 including navigation, inventory and sales. Desktop and mobile screenshots were inspected. The isolated Chrome runs also passed admin guide publishing and audit logging, the public layout checks and the garden-to-cart workflow. The role suite verified confirmation and cancellation, active session invalidation, a farmer entering the administrator workspace, demotion and restored inventory access at mobile width. Backend role tests covered both original roles and protection of the original administrator.
- Python pytest passed one contract test covering authentication, missing weights, bad input and the preprocessed image tensor. There was a TestClient dependency deprecation warning. TensorFlow inference was not executed.
- Compose configuration validated with the optional doctor profile. Images were not built or run in Docker.

## Release limitations

- Cloudinary, SMTP and real Razorpay test capture require external credentials. No email, real photo storage, refund or network payment has been verified. The webhook test uses a signed local fixture. There is no automatic refund flow or financial reconciliation for late capture after cancellation. Payment fields track the order’s current transaction, not an immutable ledger of attempts. Keep checkout test-only.
- The camera uses the device file picker with rear-facing capture hints. Hardware camera and physical phone behaviour remain unverified. Cropping is a centred square. Trained weights and model validation data were unavailable.
- The library has 23 illustrated plant entries. See [photo sources](PLANT_PHOTOS.md). The eight guides and symptom rules need horticultural review for regional use. The care calendar includes a month grid and day, week and month task lists. Reminders are date-based and unique by plant and task name. In-app notifications show due tasks. There is no independent read or unread inbox. Analytics cover totals, sales and stock, with limited drill-down.
- Before deployment, harden browser token storage, use a shared rate limiter behind a trusted proxy, review consent and private image retention, configure TLS, trace payment reconciliation, verify backups and run accessibility, load and end-to-end external service tests. There is no automatic importer for the absent historical schema.

# Running PlantTribe

## Signup and seller access

Public registration defaults to Gardener. Administrators sign in at [/admin](http://localhost:5173/admin), which redirects signed-out visitors to /admin/login. Members can still apply through /apply-admin.

FARMER_ENABLED defaults to false. Existing Farmers keep their roles and garden access. Seller tools, listing edits and shipment updates are unavailable. Gardeners can still order active products, so plan fulfilment before disabling seller tools on a live store.

To restore Farmer signup, inventory and sales, set the variable in the backend PowerShell session before starting Spring Boot.

```powershell
$env:FARMER_ENABLED = 'true'
mvn spring-boot:run
```

For Compose, set FARMER_ENABLED=true in the root .env and run `docker compose up -d --build backend`. Refresh the browser after restarting the backend. Check `GET /api/features` for the effective value. Set false and restart to hide the features again. No schema change or frontend rebuild is needed to toggle the flag. Set the same flag in the Playwright shell to enable the live seller scenarios.

## Compose and MySQL 8

From the root, make a local copy of the template. Never share the populated file.

```powershell
Copy-Item .env.example .env
```

Set distinct random DB_PASSWORD, MYSQL_ROOT_PASSWORD and JWT_SECRET (at least 32 random bytes). Use DB_USER=planttribe. Leave unused optional credentials blank. Then run

```powershell
docker compose config --quiet
docker compose up --build
```

The web entry point is http://localhost:5173. The backend uses port 8080. MySQL lives on the internal network and persists in the garden volume. Stop with `docker compose down`. To include the optional classifier run `docker compose --profile doctor up --build`. Use the supplied Compose setup for local integration only. Configure TLS and trusted database certificates before using remote hosts.

## Run services separately

Create PlantTribeDB on MySQL 8 and configure a dedicated account as described in DATABASE.md. Set DB_URL when the default jdbc:mysql://localhost:3306/PlantTribeDB is unsuitable. Load the root environment file into the **backend shell only**. This example supports unquoted KEY=value lines.

```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.+)$') { [Environment]::SetEnvironmentVariable($Matches[1],$Matches[2],'Process') }
}
Set-Location backend
mvn clean package
java -jar target/garden-1.0.jar
```

With no mvn on PATH, this Windows environment also supports the cached Maven distribution. Replace the Maven command with

```powershell
$maven = (Get-ChildItem "$HOME/.m2/wrapper/dists" -Filter mvn.cmd -Recurse | Select-Object -First 1).FullName
& $maven clean package
```

Run the frontend from another terminal as described in the README. Vite proxies /api to http://127.0.0.1:8080 by default; set API_PROXY to override that destination. Production builds use https://planpal-backend-latest.onrender.com/api by default, or VITE_API_BASE_URL can override it with an absolute API URL including /api. Set WEB_URL to the exact frontend browser origin for CORS and account email links; separate multiple allowed origins with commas. Production uses the prod profile. API_DOCS=true enables OpenAPI there when explicitly required.

## Grant or remove administrator access

Start the updated backend to apply Flyway V4 and V5. Provision the first administrator using ADMIN_EMAIL and ADMIN_PASSWORD as described below. Members sign in as gardeners or farmers, open **Apply for admin** at /apply-admin, and submit a reason. Sign in at /admin/login as an existing admin and open **Applications** at /admin/applications. Review the username, account ID and reason before selecting **Approve** or **Reject**. The applicant can see rejection feedback and apply again. Once approved they sign in again and go to /admin. To remove access open **Administration → Manage users**. Confirm the identity of the account holder before granting this permission. A promoted administrator can grant admin rights to others.

The account has one active role at a time. Its existing data stays intact, but its gardener or farmer workspace is unavailable while it has admin access. Use **Demote to gardener** or **Demote to farmer** to restore it. Both changes require the affected user to sign in again. Each change appears in the audit log. Neither the original admin nor your own account can be demoted through these controls.

The passcode-protected team tunnel blocks /api/admin. Use the local site for administrative work.

## Optional services

- Set ADMIN_EMAIL and ADMIN_PASSWORD (10 to 72 ASCII characters) for first startup to create the reserved admin username. Remove the password from the environment after initial provisioning. Changing the variable does not reset an existing account.
- JWT_SECONDS defaults to 900. Refresh tokens expire after seven days. Logout revokes all sessions for an account.
- Set CLOUDINARY_URL to the Cloudinary SDK URL for JPEG and PNG uploads. Stored URLs can be shared by anyone who obtains them. Use signed private delivery before accepting sensitive photos.
- Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD for authenticated STARTTLS mail. Users request verification under Settings. Reminder email requires both verification and opt-in.
- Set RAZORPAY_KEY_ID (rzp_test_ prefix), RAZORPAY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET. Enable automatic capture in test mode. The webhook path is /api/marketplace/payments/webhook for payment.captured and payment.failed. External webhook delivery needs a reachable HTTPS endpoint. No public endpoint is created by these instructions. DELIVERY is a fixed charge in INR, default zero.
- AI_URL defaults to http://localhost:8000 outside Docker. Configure AI_TOKEN on both services. See AI_INTEGRATION.md.
- The demo profile creates demoGarden, demoPatio, demoGrower and demoNursery, 25 garden records, 25 listings, reminders and two synthetic paid orders. Use a separate development database. Never enable demo during integration tests or production.

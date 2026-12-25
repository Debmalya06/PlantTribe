# PlantTribe

Grow together. Thrive naturally.

PlantTribe combines private plant journals, reminders, diagnosis, direct sales and seller fulfilment. The active application lives in **frontend**, **backend** and **ai-service**. The original **client** remains intact for reference. Do not start that older demo or serve the repository root.

## Current workspace preview

While the local preview processes are running, open [PlantTribe](http://localhost:5173). Use demoGarden or demoGrower. Read the temporary development password with `Get-Content .tools/demo-password`. The ignored .tools folder contains local-only test data and secrets. Do not share it. This preview uses an isolated MySQL instance on 3367, database PlantTribePreview and a loopback Spring server on 8082. The reproducible setup below uses the default ports.

## Quick local start

Requires Java 17+, Maven 3.9 and Node 22.12+ with npm. From the root in PowerShell, run the following for a private development database with example records. No external accounts are needed for the core garden and shop flows.

```powershell
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:SPRING_PROFILES_ACTIVE = 'dev,demo'
$env:DEMO_PASSWORD = [guid]::NewGuid().ToString('N')
Write-Host "Local demo password" $env:DEMO_PASSWORD
Set-Location backend
mvn spring-boot:run
```

In a second terminal from the root, run

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Visit [PlantTribe](http://localhost:5173). Use demoGarden or demoGrower and the password printed on the **first** seed. Existing passwords persist. To start with an empty H2 database, select only dev in a new working directory. The default profile uses MySQL.

For MySQL, deployment and individual service commands, read [Setup](docs/SETUP.md), [Database](docs/DATABASE.md), [Architecture](docs/ARCHITECTURE.md), [REST API](docs/API.md), [Image analysis](docs/AI_INTEGRATION.md) and [Verification and limits](docs/QA.md).

This is a local integration build. Razorpay is test-only. External storage, mail and model inference require configuration.

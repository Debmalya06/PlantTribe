# Database

Create a new database with a MySQL administrator. Choose a unique password and restrict the host to the application host.

```sql
CREATE DATABASE PlantTribeDB CHARACTER SET utf8mb4;
CREATE USER 'planttribe'@'localhost' IDENTIFIED BY '<replace-before-running>';
GRANT ALL ON PlantTribeDB.* TO 'planttribe'@'localhost';
```

Spring runs Flyway from backend/src/main/resources/db/migration on startup. V1 creates users, one-time credentials, addresses, plants, event history, schedules, products, categories, galleries, cart lines, favourites, reviews, orders, line snapshots, fulfilments, guides and audit logs. V2 adds starter guides. V3 adds listing reports. V4 adds users.previous_role. Existing administrators keep a null previous_role and are protected. Promoted administrators have a saved gardener or farmer role until demotion. V5 adds admin_applications, including the applicant, reason, status, reviewer, feedback and timestamps. New requests are serialised by locking the applicant row. Hibernate validates the account mapping. IDs use BIGINT and prices use DECIMAL. A reminder is unique by plant and task name.

No historical Spring schema was present in the three branches. For an existing installation, back up and restore to staging, create a separate fresh schema, compare columns and constraints and migrate rows in foreign-key order using a reviewed mapping. Preserve BCrypt hashes, IDs and owner references. Do not baseline unknown tables or run the initial migration over an existing schema. An automatic legacy conversion has not been verified.

The dev profile uses file H2 in MySQL mode. Automated tests default to ephemeral H2. The optional TEST_DATABASE, TEST_USER and TEST_PASSWORD settings are strictly for a new disposable MySQL schema, as the suite inserts fixtures and updates order rows.

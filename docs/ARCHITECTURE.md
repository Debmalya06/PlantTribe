# Architecture and provenance

The inspected [PlantTribe repository](https://github.com/arpandutta05/PlantTribe) had a Vite client on main and frontend-only patch branches. The supplied summaries described more recent Spring contracts. The plant alignment document and request take precedence over older string-based watering examples. The new client reuses React Router, Vite, HTML and Tailwind configuration. Legacy components and their tracked dependencies remain isolated in client.

React Hook Form and Zod collect form values. Axios sends bearer tokens to Spring. TanStack Query caches server data and invalidates it after writes. The UI keeps credentials in tab-scoped sessionStorage and serialises refresh calls. This leaves a script-access risk. A hardened deployment should isolate checkout scripts and migrate refresh tokens to secure HttpOnly cookies with CSRF protection.

Spring Security verifies JWTs, then checks the account revision and active flag. JPA manages accounts and parameterised JDBC handles the relational workflows using the same transaction manager. Database owner checks restrict private data. Stock is reserved at order creation. Fulfilment is per seller. Captured payments are checked against stored order amounts and currency. Replayed payment IDs do not reconfirm orders. A scheduler releases unpaid reservations after 30 minutes and checks opted-in reminders every 15 minutes.

## Assets

Original botanical SVG. Local photographs downloaded from images.unsplash.com under the [Unsplash licence](https://unsplash.com/license). Photo IDs by filename follow.

- 0 and 2 · 1416879595882-3373a0480b5b
- 1 · 1464226184884-fa280b87c399
- 3 · 1501004318641-b39e6451bec6
- 4 · 1471193945509-9ad0617afabf
- 7 · 1466692476868-aef1dfb1e735
- 8 · 1585320806297-9794b3e4eeae
- 11 · 1523348837708-15d4a09cfac2
- 12 · 1485955900006-10f4d324d411

Fraunces and DM Sans are distributed through Fontsource. Preserve the licence files shipped with dependencies.


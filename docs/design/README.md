# PlantTribe botanical interface

## Visual review

The public screens use empty API fixtures for a consistent comparison. The signed-in views use synthetic accounts. The workspace baselines come from the earlier project previews. The scan uses a local sample image and a delayed test response.

| View | Before | After |
| --- | --- | --- |
| Home | [Desktop](before-home-1440.jpg) · [Tablet](before-home-768.jpg) · [Phone](before-home-390.jpg) | [Desktop](after-home-1440.jpg) · [Tablet](after-home-768.jpg) · [Phone](after-home-390.jpg) |
| Sign in | [Desktop](before-login-1440.jpg) · [Phone](before-login-390.jpg) | [Desktop](after-login-1440.jpg) · [Phone](after-login-390.jpg) |
| Marketplace | [Desktop](before-market-1440.jpg) · [Phone](before-market-390.jpg) | [Desktop](after-market-1440.jpg) · [Phone](after-market-390.jpg) |
| Garden overview | [Desktop](../overview-1440.jpg) · [Phone](../overview-390.jpg) | [Desktop](after-overview-1440.jpg) · [Phone](after-overview-390.jpg) |
| Care calendar | [Desktop](../calendar-1440.jpg) · [Phone](../calendar-390.jpg) | [Desktop](after-calendar-1440.jpg) · [Phone](after-calendar-390.jpg) |
| Assistant | [Phone](../chat-390.jpg) | [Phone](after-chat-390.jpg) |
| Plant Doctor | — | [Scan in progress](after-scan-360.jpg) |

A full-page browser capture shows fixed controls at the first viewport boundary. They stay at the screen edge when scrolling.

## Implementation map

Paths are relative to frontend.

- src/style.css, src/botanical.css, src/glass.css and src/overview.css define the visual system. Fraunces headings and DM Sans controls preserve the brand. A four-pixel spacing scale, twelve-pixel control radius and eighteen-pixel panel radius unify the layout. Forest and ivory set the main contrast. Clay accents and written status labels highlight exceptions. Solid reading surfaces keep long text legible. Translucency is concentrated on floating surfaces.
- src/main.jsx and src/WorkspaceLinks.jsx share the allowed routes across desktop groups and mobile shortcuts. The header supports Escape and outside dismissal. A skip link goes to the main content. Admin counts use existing data.
- src/Home.jsx orders the page around starting a garden, checking a plant, exploring categories and finding supplies. The seasonal note sits below the original photograph so its text stays readable.
- src/ui.jsx supplies shared loading, retry, validation, product and plant cards. src/GardenOverview.jsx and src/Garden.jsx use the same next-care indicator. The photo scan follows actual request state and keeps consent and species confirmation intact.
- src/Shop.jsx covers filters, stock, wishlist, inventory search, order review and fulfilment. The checkout retains the existing delivery and payment checks.
- src/Assistant.jsx handles the navigation overlay and exposes the waiting message to assistive technology.
- e2e/botanical.spec.js checks keyboard dismissal, outside interaction, both themes and photo preview, progress and removal. e2e/garden.spec.js adds a wishlist round trip.

## Verification scope

Run npm test and npm run build in frontend. Run the full Playwright suite only with a disposable Spring Boot database and test accounts. Some tests create and delete records and change roles. The test suite deliberately simulates a rejected cart request to check recovery.

The Doctor width check covers 360, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels in both themes. The check records console errors, uncaught exceptions and failed requests. Other pages have narrower test coverage. Automated browser checks do not establish screen-reader compatibility, physical camera behaviour, diagnosis accuracy or payment settlement. Verify those separately before release.

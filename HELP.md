# Plant Doctor handover

### 2026-12-30 · Garden assistant phase 1

For local OpenRouter chat set LLM_PROVIDER=openrouter, LLM_MODEL=openrouter/free and LLM_API_KEY in config/application.properties and restart Spring Boot. The free router can select different providers per request. Without a provider setting the backend defaults to OpenAI. Use a key and model for the selected provider. Without a key, history is readable and sending is disabled. Flyway V8 creates ai_conversations and ai_turns. Deleting a plant deletes its linked chats. Open /assistant after login. Sending shares the question, up to six prior exchanges, and for plant chats a limited profile and up to six recent activity summaries. Only completed exchanges are stored.

GardenTest#privateGardenChat uses H2 and a mocked advisor to check ownership, disabled chat and saved history. Live provider and production MySQL remain unverified. Replies are synchronous. Add spending limits before public release. Retrieval, citations, photo tools and streaming remain future work.

### 2026-12-30 · Care calendar

Garden.jsx and calendar.css now separate overdue work from tasks due today. Next 7 days covers tomorrow through day seven. Day, week and month lists stay within their date range. Agenda groups work by date. Plant and task filters apply to calendar counts and lists together. Use the arrow keys to move between dates, including across years.

The frontend build, 12 frontend tests and five browser tests passed. The calendar spec uses fixtures for filters and keyboard navigation. Navigation tests exercise scheduling, persistence, snoozing and completion with an isolated Spring Boot database. See [desktop](docs/calendar-1440.jpg) and [mobile](docs/calendar-390.jpg) for sample views.

### 2026-12-30 · Explore, garden and calendar

Explore now has 50 guides with two local photos each. See docs/PLANT_PHOTOS.md for credits. Library.jsx uses query parameters q, type, light, space, water, effort and guide. Search includes Bengali aliases. catalog.js and plantGuides.js supply the editable garden defaults and care filters. plantCoverage.json is a snapshot of gardenPilot metadata and the v1 class indices. Refresh it when model coverage changes. A guide does not establish model accuracy.

Garden.jsx links confirmed identifications to the catalogue or a name-only draft for unknown species. Signed-out visitors can sign in to continue from a guide. The form leaves date and location for the gardener. The optional calendar draft defaults to a soil check tomorrow in the account timezone. Only Save reminder submits it. Existing automatic scheduling still applies when the user explicitly enters intervals or a harvest date.

Tests cover search, filters, matching, links and gallery data. Four Edge tests passed across library.spec.js and navigation.spec.js. The gallery test uses intercepted responses for 100 photos and five viewport widths. A separate test saved Tulsi through Spring Boot with an isolated H2 database, verified zero reminders before confirmation and checked the single saved reminder after reload. Calendar snooze and completion passed too. No live accounts, model weights or Plant.id credits were changed.

For the live-backend test use the isolated browser setup in docs/QA.md with a disposable H2 database on the test backend. Set LIBRARY_H2=1 only after verifying that the test server on port 8083 uses the disposable database. The test creates a temporary gardener.

### 2026-12-30 · Empty identification results

PlantConfirmation returns an empty JSON array for no matches. Garden.jsx shows the original message and retry controls when candidates are empty, missing or encoded as text. GardenTest checks the response type and Doctor.test.jsx covers all three cases. Backend and frontend suites and the frontend build passed. No live cloud request was used.

### 2026-12-30 · Confirming automatic photo identification

Restart the local launcher and refresh React. Garden.jsx now displays up to three ranked candidates with source, common name, scientific name and estimated score when available. local_v2.py returns local scores. PlantId.java requests common_names again, preserves ranked suggestions and supplies fallback names for dwarf jade, jade and ZZ plant. Old cached responses can lack scores and alternatives. Use a new photo for fresh results. The combined provider call still requires consent and may cost two credits. Live acceptance of the common-name query remains unverified.

Doctor.java and Garden.java pass automatic results through PlantConfirmation.java. No health advice is returned or written to history before confirmation. Pending selections live in one server process for 15 minutes (maximum 1,000) and expire on restart. Confirmation binds the account, garden record and index to a single-use token. Only a reliable matching top choice can reveal the prepared assessment. Other choices get a request for better evidence. None of these saves nothing. Confirmation makes no further cloud call. Manual crop checks, symptom rules, existing history and model weights are unchanged.

Verified with 25 backend tests, 4 Python tests and 6 frontend tests. Coverage includes ranking, ownership, single use, alternative selections, local inference routing and cloud request serialization.

### 2026-12-30 · Minimal Plant.id payload

The live API still returned 400 after resizing. PlantId now requests JSON and sends only images and health=all. Common names may be absent, in which case the scientific name is displayed. Diagnostic wording is filtered to a fixed vocabulary and may omit details. PlantIdTest checks the minimal payload over loopback and redaction. All 24 backend tests passed. Live acceptance is unverified. Restart the launcher and use fresh consent for a single test. A rejected submission still reserves two credits locally.

### 2026-12-30 · Local launcher and cloud photo validation

`ai-service/run_local.py` now passes a per-user limit of 20 when unset or previously set to 10. Other values and shared limits stay unchanged. Direct Spring Boot and Docker defaults remain 10. Existing reservations still count. Restart the launcher in the terminal containing the key.

PlantId.java keeps the original usage check, posts to the Kindwise SDK identification URL and prepares RGB JPEGs up to 1500 pixels on the longest edge for cloud analysis only. Doctor.java displays allowlisted validation fields and categories. Unknown responses may still give an unspecified error. No automatic photo retries. PlantIdTest covers two images over loopback and diagnostic redaction. All 24 backend tests passed. Mocked launcher checks confirmed the override. The old HTTP 400 remains unexplained and authenticated live photo submission needs verification.

### 2026-12-30 · Local limits and pre-upload failures

DoctorBudget reserves two credits before calling Plant.id. PlantId marks credit-check failures as blocked before upload so Doctor can release that reservation once. Failures after submission still count. Existing reservations are unchanged by deployment. The app distinguishes the per-user limit, shared local limit and provider credits. Local limits are cumulative. Restart Spring Boot to load this change. Backend tests passed including duplicate cancellation and retry accounting.

### 2026-12-30 · Photo request HTTP 400

The credit check succeeded on a retry but the photo POST returned HTTP 400. PlantId now sends fixed-length JSON and logs only allowlisted validation keywords on HTTP errors. PlantIdTest checks the outgoing payload and headers against a loopback server. The backend suite passed. The original rejection reason and live acceptance remain unverified.

## 2026-12-30 · Plant.id retries

Restart Spring Boot to apply Flyway V7. DoctorBudget counts attempts per photo so a fresh submission with consent can retry a failed cloud request. Each attempt reserves two local credits even if Kindwise records no charge. Successful responses including unknown matches stay cached. Pending requests remain blocked. PlantId logs the failing stage and HTTP status or exception type without the key or photos. Doctor reports rejected requests separately. Backend tests passed including retry, concurrency and budget checks. Live photo submission remains unverified.

## 2026-12-28 · Local experimental mode

From `ai-service`, restart with `.\.venv\Scripts\python.exe .\run_local.py`. The launcher defaults to `LOCAL_MODEL_VERSION=experimental`. Set `$env:LOCAL_MODEL_VERSION="v1"` before launching to revert. Standalone and production defaults remain unchanged. The earlier release decision below still applies to production.

`local_v2.py` loads the pinned `runs/gardenPilot/candidate.keras` with its metadata alongside the original 38-class crop model. Missing or changed weights disable the pilot. Check for `speciesReady` and `experimental` in launcher output. FastAPI, Spring Boot and the Doctor UI expose pilot status. Local automatic analysis runs first. Only an unresolved or unavailable check with per-request consent and configured credits can use Plant.id. Conflicting photos require a retry. Manual crop selection still uses v1.

The 25-plant pilot uses a 0.70 species threshold and 0.35 margin. Health suggestions for rose, marigold, snake plant and spider plant use provisional 0.90 and 0.35 thresholds without independent health validation. A real local /analyse smoke test identified two of four held-out Jade photos and abstained on two. Jade has no local disease labels. No retraining or promotion occurred.

**2026-12-27 · PlantPal 2.0 / PlantTribe**

**Release decision: keep v1 available by manual selection. Neither v2 candidate is approved.** The automatic flow needs a reviewed local export or an explicitly enabled cloud fallback. There is no verified local automatic species or disease coverage. The text checker remains available without the AI service. No production data was migrated or deleted during testing.

## Change history

2026-12-27 follow-up — Added an inline explanation beside the disabled automatic check in `frontend/src/Garden.jsx` and a manual-only regression test in `Doctor.test.jsx`. All five frontend tests and the production build passed. The four-test figure below describes the earlier pilot run. Model readiness and spending limits are unchanged.

| Local date | What changed and why | Evidence |
|---|---|---|
| 2026-12-26 | Earlier project work recovered the H5 model, accepted the normal and duplicate-download filenames in `ai-service/app.py`, and added `run_local.py` to coordinate FastAPI, the shared token and Spring Boot. | Local startup and synthetic inference established connectivity only. |
| 2026-12-26–27 | Earlier work added the known-crop check in `Images.java` and `Garden.java`, warned about past predictions in `frontend/src/Garden.jsx` and added an optional `PlantId.java` client. | A high-scoring tomato prediction on Jade motivated stricter routing. Dates are work-session dates, not release tags. |
| 2026-12-27 | Added `fetch_data.py`, `ornamental.py`, `prepare.py`, `flowers.py`, `combine.py`, `train.py`, `benchmark.py` and `check_legacy.py` under `ai-service`. Built two experimental checkpoints. | See [pilot metadata](docs/doctor-runs/metadata.json), [identity test](docs/doctor-runs/identity.json) and [legacy challenge](docs/doctor-runs/legacy.json). The full evaluation refused promotion. |
| 2026-12-27 | Added `local_v2.py`, an authenticated automatic endpoint, separate readiness flags, Docker packaging, optional local model version and startup without weights. Preserved original v1 inference, images and label order. | Python contract and routing tests. |
| 2026-12-27 | Updated Spring `Admin`, `Garden`, `Images` and `PlantId`. Added `Doctor`, `DoctorBudget` and [Flyway V6](backend/src/main/resources/db/migration/V6__doctor_budget.sql). Allowed 11 MB per request for two 5 MB files. Updated Compose and environment template. | H2 migrations, authenticated multipart, credit concurrency, malformed image and simulated fallback tests. |
| 2026-12-27 | Updated React `Doctor` in `frontend/src/Garden.jsx` to accept a whole plant and optional close-up, with per-request consent and an optional manual check. | Frontend tests, lint and production build. No live browser acceptance or production MySQL test. |

## What the tests actually show

- **indoorPilot** trained on 652 D4 photos, three common-name groups, nine joint condition labels. No validation or test partition. [Metadata](docs/doctor-runs/indoor.json). The initial metadata's resize wording is imprecise. Both training runs use Pillow RGB resize with its default bicubic resampling.
- **gardenPilot** trained on 2,546 images, 25 plant groups and 13 joint health labels across four groups. The other 21 groups had identity labels only. Source imbalance is substantial, with 1,135 rose examples and eight heartleaf philodendron examples.
- On 74 photographer-group validation images the exploratory script selected a score cutoff of 0.70 and a runner-up margin of 0.35. On 208 held-out ornamental images from 23 groups, raw top-1 accuracy was **114/208 (54.8%)**. The gated classifier accepted 118, of which **85 were correct and 33 wrong**. It abstained on 90/208 (43.3%). Jade recall was 2/4. Five other plants were incorrectly called Jade. Do not deploy this gate.
- The raw v1 classifier accepted **191/208 (91.8%)** unsupported ornamentals at its existing 0.60 cutoff. It called three Jade photos tomato and one peach. This offline comparison bypassed the manual crop guard. There is no matching v1 ornamental class. Median single-image CPU forward times were 57.8 ms for v1 and 153.7 ms for the candidate under local load. These exclude network, preprocessing and second-stage calls.
- These are actual licensed photos held out by creator group. Physical plant IDs and independent home/nursery sites are unknown. Published crops, similar backgrounds, lookalikes and missing species make generalization uncertain. There are no verified paired whole-plant/leaf sessions. Controlled mock tests cannot supply that evidence.
- On a separate [unknown-species challenge](docs/doctor-runs/unknown.json) of 480 untouched D9 hibiscus photos, the frozen identity gate abstained on 354 and falsely accepted 126 (26.25%): 69 snake plant, 52 rose and five cyclamen. This measures one unseen species only.
- **Unknown** for v2: general unknown-plant false acceptance, disease macro-F1, wrong-species disease rate, complete diagnosis accuracy and real credit demand. The required independent health labels, unknown plants and non-plant controls were absent. `train.py evaluate gardenPilot` exited with “Missing evaluation classes for species”. No release metrics or approved export were generated.
- At two credits per combined fallback, identity abstentions alone would cost about **86.5 credits per 100** on this sample if every abstention were sent once. Missing health coverage increases demand. With no approved local model, 100 distinct eligible requests with consent could require 200 credits before limits. Zero billable calls were made. Actual costs depend on usage, consent, cache and provider rules.
- **Tests**: 21 Maven tests passed (7 Doctor, 6 Garden, 3 PlantId, 2 PhotoCrop, 2 More, 1 FarmerDisabled), 4 pytest tests and 4 Vitest tests passed. ESLint and Vite build passed. The initial Mockito self-attach attempt stalled on Windows. Explicitly loading the Java agent resolved it. FastAPI test client deprecation and Vite chunk-size warnings remain. Cloud responses and the 99.7% tomato routing regression use fixtures. No claim of live remote accuracy.

## Plant coverage

Count each plant group once. Names are reference taxa, sometimes only a genus. Neither the legacy file nor a common-name label establishes the exact species of every training image. “Healthy” means an explicit label exists. No local group has independently verified end-to-end disease performance. The optional remote service has **zero live-verified groups** here. Never assume that a configured key guarantees coverage for a particular plant.

### 14 manual crop groups · v1

Source V0 for every row. The [runtime label order](ai-service/class_indices.json) has 38 outputs, including 12 healthy labels. Each row is selectable in the legacy UI. Automatic crop identification is unavailable. Only label membership and the routing contract were checked, with no in-domain accuracy test. Confirm training order with the model author. No healthy output exists for orange or squash, and blueberry, raspberry and soybean lack problem labels.

| Manual crop | Scientific reference | Problem labels | Healthy |
|---|---|---|---|
| Apple | Malus domestica | Apple scab, black rot, cedar apple rust | Yes |
| Blueberry | Vaccinium spp. | None | Yes |
| Cherry (including sour) | Prunus spp. | Powdery mildew | Yes |
| Corn (maize) | Zea mays | Cercospora leaf spot / gray leaf spot, common rust, northern leaf blight | Yes |
| Grape | Vitis spp. | Black rot, Esca (black measles), leaf blight (Isariopsis leaf spot) | Yes |
| Orange | Citrus spp. | Huanglongbing (citrus greening) | No |
| Peach | Prunus persica | Bacterial spot | Yes |
| Bell pepper | Capsicum annuum | Bacterial spot | Yes |
| Potato | Solanum tuberosum | Early blight, late blight | Yes |
| Raspberry | Rubus spp. | None | Yes |
| Soybean | Glycine max | None | Yes |
| Squash | Cucurbita spp. | Powdery mildew | No |
| Strawberry | Fragaria spp. | Leaf scorch | Yes |
| Tomato | Solanum lycopersicum | Bacterial spot, early blight, late blight, leaf mold, Septoria leaf spot, two-spotted spider mite, target spot, yellow leaf curl virus, mosaic virus | Yes |

### 25 experimental groups · gardenPilot, disabled

Every row below is **unverified**. Correct/test and precision/recall are for the exploratory identity gate only. A dash means a zero denominator. Zero test examples means the class was absent, even if there were false predictions. The four rows with condition labels have **no independent health test examples**. D4 supplies common-name groups only. Equivalence with scientific taxa in D3 needs expert confirmation.

| Group | Scientific reference | Data | Experimental problem labels | Healthy | Correct/test | Precision | Recall |
|---|---|---|---|---|---:|---:|---:|
| African violet | *Saintpaulia spp.* | D3 | None | No | 3/3 | 37.5% | 100.0% |
| Aglaonema | *Aglaonema spp.* | D3 | None | No | 4/20 | 50.0% | 20.0% |
| Aloe vera | *Aloe vera* | D3 | None | No | 2/3 | 28.6% | 66.7% |
| Anthurium | *Anthurium spp.* | D3 | None | No | 0/2 | — | 0.0% |
| Boston fern | *Nephrolepis exaltata* | D3 | None | No | 8/18 | 88.9% | 44.4% |
| Chrysanthemum | *Chrysanthemum spp.* | D3 | None | No | 5/8 | 100.0% | 62.5% |
| Cyclamen | *Cyclamen spp.* | D3 | None | No | 12/20 | 92.3% | 60.0% |
| Daffodil | *Narcissus spp.* | D3 | None | No | 3/6 | 100.0% | 50.0% |
| Daylily | *Hemerocallis spp.* | D3 | None | No | 7/11 | 87.5% | 63.6% |
| Dieffenbachia | *Dieffenbachia spp.* | D3 | None | No | 5/11 | 62.5% | 45.5% |
| Heartleaf philodendron | *Philodendron hederaceum* | D3 | None | No | 0/10 | — | 0.0% |
| Holiday cactus | *Schlumbergera spp.* | D3 | None | No | 0/2 | — | 0.0% |
| Jade | *Crassula ovata* | D3 | None | No | 2/4 | 28.6% | 50.0% |
| Marigold | *Tagetes spp.* | D7 | Alternaria leaf blight, pest damage | Yes | 0/0 | — | — |
| Monstera | *Monstera deliciosa* | D3 | None | No | 5/23 | 100.0% | 21.7% |
| Moth orchid | *Phalaenopsis spp.* | D3 | None | No | 3/3 | 75.0% | 100.0% |
| Parlor palm | *Chamaedorea elegans* | D3 | None | No | 2/10 | 100.0% | 20.0% |
| Peace lily | *Spathiphyllum spp.* | D3 | None | No | 4/5 | 80.0% | 80.0% |
| Poinsettia | *Euphorbia pulcherrima* | D3 | None | No | 8/12 | 88.9% | 66.7% |
| Pothos | *Epipremnum aureum* | D3 | None | No | 1/14 | 50.0% | 7.1% |
| Rose | *Rosa spp.* | D7 | Botrytis blight, pest damage, rose mosaic virus | Yes | 0/0 | 0.0% | — |
| Snake plant | *Dracaena trifasciata* | D3 + D4 | Anthracnose, leaf withering (symptom) | Yes | 3/7 | 100.0% | 42.9% |
| Spider plant | *Chlorophytum comosum* | D3 + D4 | Fungal leaf spot, leaf tip necrosis (symptom) | Yes | 6/9 | 85.7% | 66.7% |
| Tulip | *Tulipa spp.* | D3 | None | No | 2/5 | 66.7% | 40.0% |
| ZZ plant | *Zamioculcas zamiifolia* | D3 | None | No | 0/2 | 0.0% | 0.0% |

The earlier **indoorPilot** (D4) also trained on the same snake and spider categories and a separate unresolved “Money plant” class (bacterial wilt, manganese toxicity, healthy). This is not an extra verified species. The larger run excluded this ambiguous label. It must not be silently mapped to pothos, Jade or Chinese money plant.

### 34 requested groups without a trained local label

For every row below, local automatic ID, manual crop selection, health labels and healthy class are absent. No active model, plant-specific tests or verified remote results. Source IDs indicate leads only. These 34 plus 16 of the pilot groups cover the original 50 garden targets. Nine other pilot groups came from the ornamental source.

| Requested group | Scientific reference | Candidate source |
|---|---|---|
| Hibiscus | *Hibiscus spp.* | D8/D9/D11. D9 was used only to test rejection of an unseen species, with 126 false matches out of 480. |
| Tulsi | *Ocimum tenuiflorum* | D10 |
| Neem | *Azadirachta indica* | D10/D11/D12 |
| Patharkuchi | *Kalanchoe pinnata* | D10/D11 |
| Rubber plant | *Ficus elastica* | Unknown |
| Areca palm | *Dypsis lutescens* | Unknown |
| Jasmine | *Jasminum spp.* | Unknown |
| Bougainvillea | *Bougainvillea spp.* | Unknown |
| Calathea | *Calathea / Goeppertia spp.* | D1 |
| Lucky bamboo | *Dracaena sanderiana* | D1 |
| Croton | *Codiaeum variegatum* | Unknown |
| Fiddle-leaf fig | *Ficus lyrata* | Unknown |
| English ivy | *Hedera helix* | Unknown |
| Chinese money plant | *Pilea peperomioides* | Unknown |
| Madagascar periwinkle | *Catharanthus roseus* | Unknown |
| Dahlia | *Dahlia spp.* | Unknown |
| Zinnia | *Zinnia spp.* | Unknown |
| Petunia | *Petunia spp.* | Unknown |
| Sunflower | *Helianthus annuus* | Unknown |
| Butterfly pea | *Clitoria ternatea* | Unknown |
| Tuberose | *Agave amica* | Unknown |
| Crape jasmine | *Tabernaemontana divaricata* | Unknown |
| Gardenia | *Gardenia spp.* | Unknown |
| Orchid tree (Kanchan) | *Bauhinia spp.* | Unknown |
| Mint | *Mentha spp.* | Unknown |
| Coriander | *Coriandrum sativum* | Unknown |
| Curry leaf | *Murraya koenigii* | Unknown |
| Betel | *Piper betle* | D11 |
| Lemongrass | *Cymbopogon spp.* | Unknown |
| Rosemary | *Salvia rosmarinus* | Unknown |
| Lavender | *Lavandula spp.* | Unknown |
| Coleus | *Coleus spp.* | Unknown |
| Begonia | *Begonia spp.* | Unknown |
| Portulaca | *Portulaca spp.* | Unknown |

## Source register and training provenance

All paths in this section are relative to `ai-service/`. V0 is the supplied legacy model. Its raw images, dataset URLs, ownership terms, augmentation, split sizes, notebook and original training-time label order are **unknown**. The working tree and local Git history yielded no original training material. The supplied runtime mapping is not proof of origin. No legacy photos were merged.

The links below identify the versions reviewed. All Mendeley releases list [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute creators, link the license and record changes when reusing or sharing. This license permits commercial reuse subject to its terms. D3 licenses vary by photo. Preserve the [credit sheet](https://huggingface.co/datasets/vmmirchev/ornamental-plants-23/blob/main/credits.csv), including creator, source, changes, license and applicable ShareAlike obligations. The importer accepts CC BY, BY-SA, CC0 and public domain tags and skips the generic Attribution tag. Review individual rights before publishing any assets. No image binaries are included in Git.

Source counts are publisher statements. Run counts are actual **train / validation / test** counts. A skipped source has 0/0/0 in both runs. Unstated publisher partitions are unknown. All experiments added zero generated or augmented copies. Local raw paths follow `data/raw/<ID>.zip` for complete releases and `data/raw/<ID>.part` for incomplete ones. The same ID with `.json` is a file listing, not a download. D3 uses `data/raw/credits.csv` and `data/ornamental/<hashed filename>`. D4 and D7 training inputs use `data/<ID>/`. D7 also uses `data/raw/flowers.zip`. Ignore the truncated `59retry.zip`.

| Source and version | Plants and labels | Original / augmented counts | Actual use or reason skipped |
|---|---|---|---|
| D1 [59rz3cj69v/1](https://data.mendeley.com/datasets/59rz3cj69v/1) | Indoor classification — Aloe, Aralia, Kamini bonsai, Monstera, money plant, purple heart, snake, spider, lucky bamboo and Calathea | 1,920 total, unknown breakdown | Timed out twice. Publisher split 1,340/290/290 is not our split. |
| D2 [ct79299k27/1](https://data.mendeley.com/datasets/ct79299k27/1) | Indoor varieties — Aglaonema, Cryptanthus, devil’s ivy, heartleaf philodendron, N-Joy pothos, Rhaphidophora and ZZ | 1,172 / 7,000 released augmented | Partial archive. Separate originals from augmented variants and resolve cultivar overlap. |
| D3 [ornamental v20261208_132536](https://huggingface.co/datasets/vmmirchev/ornamental-plants-23) | Ornamental Plants 23 — identity only, all 23 groups in pilot table except rose and marigold | 1,461 publisher photos / unknown | gardenPilot 625/74/208, five excluded from 912 downloaded at snapshot. Publisher credits list 1,419 Wikimedia and 42 iNaturalist images. 1,399 files ultimately downloaded. 487 arrived after the snapshot. Three generic attribution tags were skipped and 59 additional photos were unavailable. |
| D4 [7wbstnfpjy/1](https://data.mendeley.com/datasets/7wbstnfpjy/1) | Indoor Plant Disease — money, snake and spider, condition names in pilot table and note | 787 / 4,722 traditional set plus unknown synthetic count | indoorPilot 652/0/0, 135 flagged. gardenPilot 453/0/0, 334 excluded including all money plant images. Only 01_raw_dataset.zip used. |
| D5 [mdtpp2cmj4/1](https://data.mendeley.com/datasets/mdtpp2cmj4/1) | Rose — black spot, downy mildew, insects, healthy | 2,048 / 20,480 | Timed out. Compare with D6 before inclusion. |
| D6 [sfxcjwf6cb/1](https://data.mendeley.com/datasets/sfxcjwf6cb/1) | Rose — black spot, downy mildew, mosaic, insects, healthy | 4,725 total, unknown breakdown | Partial transfer. Check possible overlap with D5/D7. |
| D7 [p3g46cwz7r/1](https://data.mendeley.com/datasets/p3g46cwz7r/1) | Rose and marigold — seven labels in pilot table | 3,449 files, original/augmented breakdown unknown | gardenPilot 1,468/0/0. Excluded 1,981 near-duplicate candidates. Processed backgrounds and inconsistent augmentation descriptions preclude independent evaluation. |
| D8 [k8pp8cbp8k/3](https://data.mendeley.com/datasets/k8pp8cbp8k/3) | Hibiscus — healthy, edge damage, Citruspot, Slidely Disease (source spelling), spotting, fungal infection, senescence, wrinkling | 1,777 total, unknown breakdown | Downloaded after training. Review ambiguous labels and original vs processed zip. |
| D9 [wwpxmwdd7v/1](https://data.mendeley.com/datasets/wwpxmwdd7v/1) | Hibiscus — healthy / diseased only | 480 total, unknown breakdown | Downloaded. Evaluation only, 0/0/480 unknown-species challenge (240 healthy and 240 diseased). No named diseases. |
| D10 [ncg7kk3gwx/1](https://data.mendeley.com/datasets/ncg7kk3gwx/1) | Medicinal leaves — Kalanchoe (web blight, yellow, yellow blight), neem (leaf spot, web blight, yellow), tulsi (downy mildew, web blight, yellow spot), each with healthy | 2,547 total / unknown | Transfer timed out. |
| D11 [89rfgtxbdc/1](https://data.mendeley.com/datasets/89rfgtxbdc/1) | Medicinal leaf health — aloe, neem, hibiscus, Kalanchoe, betel. Healthy, chlorosis, drying, disease and growth stages | 1,323 / 14,677 | Connection reset. Multiple original releases. Reconcile provenance and duplicates first. |
| D12 [sjtxmcv5d4/3](https://data.mendeley.com/datasets/sjtxmcv5d4/3) | Neem — Alternaria, dieback, leaf blight, miners, miners with mildew, powdery mildew, healthy | 2,544 / 0 | DNS failure. Verify overlap with D10/D11. |

D4 is credited to Nishad Mahmud. See each linked record for every contributor. D7 was resized to 224×224 and converted to RGB PNG. D3 contains publisher-cropped JPEGs. [iNaturalist](https://help.inaturalist.org/en/support/solutions/articles/151000223300-how-i-download-inaturalist-photos-to-use-for-research-) was also considered independently. No standalone iNaturalist import or verified nursery pairs were available (version, path, labels, license and counts unknown, 0/0/0). Do not infer disease from an identity label.

The frozen [first manifest](ai-service/manifest.csv) and [expanded manifest](ai-service/combined.csv) include hashes, labels, missing plant IDs, quality flags and split membership. Entire D4 and D7 sources are training-only. D3 is grouped by hashed creator credit or source page with a deterministic split. Near-duplicates are flagged using a 64-bit difference hash at Hamming distance ≤4. This can remove distinct similar leaves or miss transformed copies. Audit exclusions and creator aliases before expanding. The two pilots share data and are not independent evaluations of one another.

## How Plant Doctor runs

1. React sends the whole image as `file` and optional same-plant close-up as `leaf` to authenticated Spring `POST /api/diagnose-plant`, optionally under `/api/plants/{id}/diagnose-plant`. Spring checks ownership, file type, size (5 MB each, 20 MP, 64 px minimum side), re-encodes to remove metadata and screens for low detail. The sharpness heuristic may reject genuine smooth leaves or accept noisy photos.
2. Spring calls private FastAPI `/analyse` with a bearer token. The reviewed model must clear both score and margin gates. A conflicting close-up stops diagnosis. Health is accepted only if its global winner is allowed for that group. A supported legacy crop without a new health head may use v1 after an independent crop match. The current pilot has no legacy crop identity labels. No symptom implies a confirmed cause.
3. If local results are missing or partial, the unchecked consent box permits a single Plant.id v3 request for these photos. It resets on photo change and submission. Without consent no cloud call is made. React exposes this option only with a configured key and limits of at least two. Spring checks provider usage before a billable request. Remote matches require at least 0.70 with a lead of 0.20. A different scientific identity blocks the remote diagnosis. A missing health result leaves the identity visible. A failed service, timeout, missing key, authentication problem, request limit or exhausted credits produces a limitation message. Conflicting or unresolved results are not confirmed diagnoses.
4. V6 uses a database row lock and an independent transaction to reserve two credits before network I/O. The caps are cumulative across restarts. The cache is keyed by account and the hash of the ordered re-encoded files. Concurrent duplicates return pending. Completed matches are reused within that account. No automatic billable retry. Changed photos or different ordering can produce different keys. Pending, failed and usage-check requests can consume a local reservation even when unbilled. Reconcile with the provider before manually adjusting the ledger. There is no automatic reset or expiry. A repeated cached result does not add history to a newly selected plant.
5. The automatic response includes species, condition, identification and health status, sources, versions, limitations and next step. Only a possible identity is logged with text in activity history. The automatic path does not store photos in Cloudinary. The separate manual `/diagnose-image` path compares a selected crop with v1 and can store the photo if Cloudinary is configured. A wrong manual selection can still lead to a wrong result. The text `/diagnose` route uses independent keyword rules. See [API](docs/API.md).

[Kindwise trial terms](https://www.kindwise.com/faqs-admin-panel) list 100 initial credits and one additional credit for health on top of one identification credit. Check the actual account allocation and [usage](https://www.kindwise.com/handbook). There is no assumption of a monthly reset.

## Run and test on Windows

Use JDK 21 (project targets 17), Maven, MySQL 8, Node with npm and Python 3.13. See [setup](docs/SETUP.md) for database creation. Set `DB_URL`, `DB_USER`, `DB_PASSWORD` in the backend shell for your own schema. Use explicit settings because local defaults may differ from setup examples. Review the tracked application properties before sharing or committing. Move any local credentials out of Git. Keep `JWT_SECRET` private and stable for persistent sessions. Optional `CLOUDINARY_URL` controls legacy storage.

The launcher starts FastAPI on localhost port 8000 then Maven on 8080. It sets `AI_URL` and a temporary shared `AI_TOKEN`. Separate processes need matching tokens. Without a JWT secret the launcher generates one and sessions expire on restart. For optional cloud use set `PLANT_ID_API_KEY`, `PLANT_ID_CREDIT_LIMIT` (shared default 0) and `PLANT_ID_USER_LIMIT` (default 10) in the backend terminal. Keep production billing off unless explicitly authorized. See [AI setup](docs/AI_INTEGRATION.md).

PowerShell from the repository root. The existing virtual environment and components were exercised. Fresh installation, production startup, live cloud access and Docker were not revalidated in this pass.

```powershell
# First setup only
py -3.13 -m venv ai-service\.venv
.\ai-service\.venv\Scripts\python.exe -m pip install -r docs\doctor-runs\python-windows.txt
# Terminal 1, also the rollback command after stopping any existing launcher
$env:LOCAL_MODEL_VERSION = "v1"
.\ai-service\.venv\Scripts\python.exe ai-service\run_local.py
# Terminal 2
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Check `http://127.0.0.1:8000/health` and authenticated `/api/doctor/status`. Legacy availability is separate from `speciesReady` and `healthReady`. With v1 and cloud disabled, automatic analysis remains unavailable. Use **Already know the crop?** or text symptoms. Stop and restart the launcher to change versions. No schema downgrade is necessary.

Test commands from root, using an isolated H2 database. Leave TEST_DATABASE unset. The agent path below is the local Windows workaround used for these tests.

```powershell
Push-Location ai-service
.\.venv\Scripts\python.exe -m pytest -q
Pop-Location
Push-Location backend
$env:MAVEN_OPTS = "-javaagent:$HOME/.m2/repository/org/mockito/mockito-core/5.17.0/mockito-core-5.17.0.jar"
mvn -o -q "-DforkCount=0" test
Pop-Location
Push-Location frontend
npm.cmd run test
npm.cmd run lint
npm.cmd run build
Pop-Location
```

The offline Maven invocation requires cached dependencies. For a new machine resolve them online first. Use a separate shell for Maven options.

## Reproduction and rollback

The original model and labels were checked before and after work. All paths below are under `ai-service`. Model binaries, raw data and local runs are ignored. Back them up outside Git before moving machines.

| Artifact | SHA-256 |
|---|---|
| models/plant_disease_prediction_model.h5 | D4332642B938DA0A3C7CAC58FD102FE8EDF56B0494F1EBE1CB54093E83289C32 |
| class_indices.json | 9E987A8F879DB5F59F10B3AAB3E9601ED814CF81B0BC67F0B13DAD5D7B62ED9B |
| runs/indoorPilot/candidate.keras | F1675FDB358939AC0DF9D1B6B9461044FAAFBDB404DEA5A2AB58EABC48661B74 |
| runs/gardenPilot/candidate.keras | 2A31A68257EC125F30A584546ABF294BB9E6F0D6D51F797581600B1B53EBDC9B |
| combined.csv | 3839F2F2038EDE35E368AF85941B8E09F0141DB3DD596712EF4A4701CE8B4F22 |

v1 reads RGB 224×224 pixels scaled by 255. Both pilots use frozen MobileNetV2 width 0.35 with two learned heads, 224×224 RGB scaled to [-1,1], seed 427, 12 epochs, Adam and dropout. Each run stores its manifest and metadata beside the checkpoint. Experiment versions are in [the dependency snapshot](docs/doctor-runs/python-windows.txt). The candidate does not use the original H5 as initialization.

Commands for future experiments, **not required for startup**. Choose a fresh run name. Use frozen manifest rows and matching file hashes to reproduce the measured subset. Running combine again includes later downloads and changes the experiment. Preserve the original CSV files in a separate worktree first.

```powershell
Set-Location ai-service
$py = ".\.venv\Scripts\python.exe"
& $py fetch_data.py 7wbstnfpjy p3g46cwz7r
& $py ornamental.py
& $py prepare.py
& $py flowers.py
& $py combine.py
& $py train.py train newGarden --manifest combined.csv
& $py benchmark.py newGarden
& $py check_legacy.py newGarden
& $py train.py evaluate newGarden
# Only after independent evaluation passes and a human reviews the evidence
& $py train.py export newGarden --reviewed
```

The component scripts were exercised on the two snapshots. Export has not been exercised on an approved model. The example above cannot pass the release gate with the current data. An approved export needs `models/v2/<run>/model.keras` and `metadata.json`. Set LOCAL_MODEL_VERSION to that run name and restart. Missing or unapproved exports cannot provide automatic ID. Return to v1 using the earlier command.

## Next work

1. Obtain the original notebook, label order, rights and original training images from the model author. Finish failed downloads and audit D3 credits, mislabeled samples and image duplicates across sources. Large incomplete files remain in ignored local storage.
2. To add a plant, verify the taxon and condition with a qualified reviewer. Add appropriately licensed whole-plant and paired leaf images, with stable plant/session IDs, scientific names, sources, hashes, label type and split. Keep every physical plant and derivative within one split. Use empty condition fields for identity-only photos. Add independent healthy, affected, non-plant and unknown examples across new homes and nurseries.
3. Balance representation, test confusion between lookalikes, evaluate the actual paired path and verify each allowlist. Do not promote on aggregate accuracy. Investigate the high Jade false-positive rate. Compare other backbones and include legacy crop identity examples before claiming automatic crop support.
4. Verify MySQL concurrency, real API failure responses, consent UX and latency in staging before allowing real charges. Review retention and removal of account-scoped result caches. No paid request was authorized by this evaluation.

**Maintenance:** Update HELP.md, the source register, checksums, coverage tables, measured results and change history whenever a model, dataset, supported plant or workflow changes. Record missing evidence explicitly.

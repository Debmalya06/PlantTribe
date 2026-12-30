# Plant Doctor

## Optional Plant.id photo check

Set `PLANT_ID_API_KEY` in the backend terminal before starting the launcher. For Compose, set it in the root .env and recreate the backend. Use a Plant.id key from https://admin.kindwise.com/ with health assessment enabled. Keep the key out of React and version control.

From the ai-service directory in Windows PowerShell, run

```powershell
$env:PLANT_ID_API_KEY = (Get-Credential -UserName PlantId -Message "Enter the Plant.id key as the password").GetNetworkCredential().Password
.\.venv\Scripts\python.exe .\run_local.py
```

Set PLANT_ID_CREDIT_LIMIT and PLANT_ID_USER_LIMIT in backend credits before starting the launcher. The shared default of zero disables cloud spending. A configured key and both limits of at least two enable the optional sharing checkbox. This does not verify credits or authentication. The automatic path tries a reviewed local model first and only sends re-encoded photos to Kindwise after explicit consent and an inconclusive or unavailable local check. The separate legacy crop check stays local for inference. See [HELP.md](../HELP.md) for versions, reservations, failure handling and dataset status.

The cloud path uses a display threshold of 0.70 and a minimum lead of 0.20 over the next suggestion. These are uncalibrated filters. Weak species matches are rejected. Weak health suggestions are reported as inconclusive.

## Local crop model

The [Image Analyser](https://github.com/SnehashisKundu/Image-Analyser-App) snapshot contained class_indices.json and TensorFlow inference code, with four fallback advice entries, but no trained H5 weights. The actual network architecture and accuracy cannot be verified from the loader. Check upstream permissions before distributing model materials.

The private FastAPI adapter preserves the numeric order of the 38 labels, RGB conversion, 224 × 224 resize, float32 scaling by 255 and optional softmax for logits. Labels cover apple, blueberry, cherry, corn, grape, orange, peach, bell pepper, potato, raspberry, soybean, squash, strawberry and tomato. Coverage differs by species. This classifier cannot reliably reject unrelated images. The 0.60 threshold is an uncalibrated display heuristic. Scores are model outputs, not disease probabilities validated in the field.

Place the matching trusted model at `ai-service/models/plant_disease_prediction_model.h5`. The older filename `plant_disease_prediction_model (1).h5` also works. Confirm the label order with the training author before relying on predictions.

For local development with the virtual environment installed, stop any existing Spring Boot and AI processes and run the following from the project root. The launcher generates a temporary shared AI token, waits for the model and starts Spring Boot with the current terminal's database settings. It uses the terminal's `JWT_SECRET` when set. Otherwise, it generates a temporary signing key for Spring Boot, so you will need to sign in again after each restart. Start the frontend separately.

```powershell
.\ai-service\.venv\Scripts\python.exe .\ai-service\run_local.py
```

To install dependencies and run the AI service separately, use the same AI_TOKEN as Spring in a separate PowerShell terminal from the root. Use your installed Python version (3.12 or 3.13).

```powershell
Set-Location ai-service
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt pytest httpx
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

GET /health reports availability. POST /predict requires an internal bearer token and a multipart file. Invalid images return 422, missing model 503. A successful result contains details and, when above threshold, species, condition and confidence. The browser sends photos only to Spring. The service is private and should remain off the public network.

Text diagnosis uses two transparent checks. References to spots, patches and mould suggest checking damage and leaf infection. Yellowing, wilting and drooping suggest inspecting root-zone moisture. Other symptoms receive a general inspection checklist. These are possible causes, with no trained prediction. No external generative service is called.


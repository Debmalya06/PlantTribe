# Plant Doctor

The [Image Analyser](https://github.com/SnehashisKundu/Image-Analyser-App) snapshot contained class_indices.json and TensorFlow inference code, with four fallback advice entries, but no trained H5 weights. The actual network architecture and accuracy cannot be verified from the loader. Check upstream permissions before distributing model materials.

The private FastAPI adapter preserves the numeric order of the 38 labels, RGB conversion, 224 × 224 resize, float32 scaling by 255 and optional softmax for logits. Labels cover apple, blueberry, cherry, corn, grape, orange, peach, bell pepper, potato, raspberry, soybean, squash, strawberry and tomato. Coverage differs by species. This classifier cannot reliably reject unrelated images. The 0.60 threshold is an uncalibrated display heuristic. Scores are model outputs, not disease probabilities validated in the field.

Place the matching trusted model at `ai-service/models/plant_disease_prediction_model (1).h5`. Use Python 3.12. In a separate PowerShell terminal from the root, with the same AI_TOKEN as Spring, run

```powershell
Set-Location ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt pytest httpx
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

GET /health reports availability. POST /predict requires an internal bearer token and a multipart file. Invalid images return 422, missing model 503. A successful result contains details and, when above threshold, species, condition and confidence. The browser sends photos only to Spring. The service is private and should remain off the public network.

Text diagnosis uses two transparent checks. References to spots, patches and mould suggest checking damage and leaf infection. Yellowing, wilting and drooping suggest inspecting root-zone moisture. Other symptoms receive a general inspection checklist. These are possible causes, with no trained prediction. No external generative service is called.


import io
from fastapi.testclient import TestClient
from PIL import Image
import app


def test_contract(monkeypatch):
    monkeypatch.setenv("AI_TOKEN", "fixture")
    monkeypatch.setattr(app, "model", None)
    client = TestClient(app.app)
    assert client.get("/health").json()["available"] is False
    assert client.get("/health").json()["classes"] == 38
    assert client.post("/predict", files={"file": b"bad"}).status_code == 401
    client.headers["Authorization"]="Bearer fixture"
    assert client.post("/predict", files={"file": b"bad"}).status_code == 422
    photo = io.BytesIO()
    Image.new("RGB", (90, 120), "red").save(photo, "PNG")
    batch = app.preprocess(photo.getvalue())
    assert batch.shape == (1, 224, 224, 3)
    assert batch[0, 0, 0].tolist() == [1, 0, 0]
    assert client.post("/predict", files={"file": photo.getvalue()}).status_code == 503


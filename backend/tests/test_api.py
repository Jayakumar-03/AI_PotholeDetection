"""Independent tests for the HELIOS FastAPI pothole detection backend."""

from __future__ import annotations

import io
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import MODEL_PATH
from app.inference import PotholeDetector, confidence_to_severity
from app.main import app


class _FakeTensor:
    def __init__(self, arr: np.ndarray) -> None:
        self._arr = arr

    def cpu(self) -> "_FakeTensor":
        return self

    def numpy(self) -> np.ndarray:
        return self._arr


class _FakeBoxes:
    def __init__(self, xyxy: np.ndarray, conf: np.ndarray, cls: np.ndarray) -> None:
        self.xyxy = _FakeTensor(xyxy)
        self.conf = _FakeTensor(conf)
        self.cls = _FakeTensor(cls)

    def __len__(self) -> int:
        return len(self.conf._arr)


class _FakeYoloModel:
    task = "detect"
    names = {0: "pothole"}
    device = "cpu"

    def predict(self, source, conf=0.25, imgsz=640, verbose=False):
        boxes = _FakeBoxes(
            xyxy=np.array([[100.0, 50.0, 300.0, 200.0]], dtype=np.float32),
            conf=np.array([0.88], dtype=np.float32),
            cls=np.array([0.0], dtype=np.float32),
        )
        return [SimpleNamespace(boxes=boxes)]


def _make_png_bytes(width: int = 640, height: int = 400) -> bytes:
    img = Image.new("RGB", (width, height), color=(90, 90, 90))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_severity_mapping():
    assert confidence_to_severity(0.90) == "CRITICAL"
    assert confidence_to_severity(0.85) == "CRITICAL"
    assert confidence_to_severity(0.75) == "HIGH"
    assert confidence_to_severity(0.55) == "MEDIUM"
    assert confidence_to_severity(0.30) == "LOW"


def test_health_and_predict_with_fake_detector():
    with TestClient(app) as client:
        app.state.detector = PotholeDetector(
            model=_FakeYoloModel(),
            weights_path=Path("models/best.pt"),
            metadata={"metrics": {"mAP50": 0.8}},
        )

        health_res = client.get("/health")
        assert health_res.status_code == 200
        assert health_res.json()["model_loaded"] is True

        status_res = client.get("/api/v1/model/status")
        assert status_res.status_code == 200
        assert status_res.json()["loaded"] is True
        assert status_res.json()["classes"] == {"0": "pothole"}

        pred_res = client.post(
            "/api/v1/predict",
            files={"file": ("road.png", _make_png_bytes(), "image/png")},
            data={"conf": "0.25", "mission_id": "MSN-TEST"},
        )
        assert pred_res.status_code == 200
        body = pred_res.json()
        assert body["detection_count"] == 1
        assert body["boxes"][0]["label"] == "pothole"
        assert body["boxes"][0]["severity"] == "CRITICAL"
        assert body["detections"][0]["missionId"] == "MSN-TEST"

        hist_res = client.get("/api/v1/detections", params={"mission_id": "MSN-TEST"})
        assert hist_res.status_code == 200
        assert len(hist_res.json()["detections"]) >= 1


def test_predict_rejects_invalid_image_and_missing_model():
    with TestClient(app) as client:
        app.state.detector = PotholeDetector(
            model=_FakeYoloModel(),
            weights_path=Path("models/best.pt"),
        )
        bad_res = client.post(
            "/api/v1/predict",
            files={"file": ("broken.jpg", b"not-an-image", "image/jpeg")},
        )
        assert bad_res.status_code == 400
        assert bad_res.json()["reason"] == "INVALID_IMAGE"

        app.state.detector = None
        app.state.load_error = "Missing best.pt"
        missing_res = client.post(
            "/api/v1/predict",
            files={"file": ("road.png", _make_png_bytes(), "image/png")},
        )
        assert missing_res.status_code == 503
        assert missing_res.json()["reason"] == "MODEL_NOT_LOADED"


@pytest.mark.skipif(not MODEL_PATH.exists(), reason="Real best.pt not yet placed in backend/models/best.pt")
def test_real_model_startup_and_inference():
    with TestClient(app) as client:
        health_res = client.get("/health")
        assert health_res.status_code == 200
        assert health_res.json()["model_loaded"] is True

        status_res = client.get("/api/v1/model/status")
        assert status_res.status_code == 200
        status_json = status_res.json()
        assert status_json["loaded"] is True
        assert status_json["task"] == "detect"
        assert status_json["classes"] == {"0": "pothole"}

        pred_res = client.post(
            "/api/v1/predict",
            files={"file": ("road.png", _make_png_bytes(), "image/png")},
        )
        assert pred_res.status_code == 200
        assert "detection_count" in pred_res.json()

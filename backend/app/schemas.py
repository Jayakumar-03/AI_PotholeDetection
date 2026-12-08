"""Pydantic schemas aligned with HELIOS mobile contracts (src/types.ts)."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

DetectionSeverity = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class ErrorEnvelope(BaseModel):
    ok: bool = False
    reason: str
    message: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    model_loaded: bool
    timestamp: str


class ModelStatusResponse(BaseModel):
    loaded: bool
    model_name: str
    weights_file: str
    task: str | None = None
    classes: dict[int, str] | None = None
    imgsz: int
    default_conf: float
    device: str
    error: str | None = None
    metadata: dict[str, Any] | None = None


class BoundingBoxPct(BaseModel):
    left: float = Field(..., ge=0.0, le=100.0)
    top: float = Field(..., ge=0.0, le=100.0)
    width: float = Field(..., ge=0.0, le=100.0)
    height: float = Field(..., ge=0.0, le=100.0)


class DetectionBox(BaseModel):
    detection_id: str
    label: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    severity: DetectionSeverity
    xyxy: list[float]
    pct: BoundingBoxPct


class GpsInfo(BaseModel):
    latitude: float | None = None
    longitude: float | None = None
    source: Literal["exif", "request", "none"]


class PotholeDetection(BaseModel):
    """Exact match to PotholeDetection in mobile src/types.ts."""

    id: str
    missionId: str
    timestamp: str
    latitude: float
    longitude: float
    confidence: float = Field(..., ge=0.0, le=1.0)
    severity: DetectionSeverity


class PredictionResponse(BaseModel):
    prediction_id: str
    timestamp: str
    inference_ms: float
    image_width: int
    image_height: int
    conf_threshold: float
    detection_count: int
    gps: GpsInfo
    boxes: list[DetectionBox]
    detections: list[PotholeDetection]


class DetectionsListResponse(BaseModel):
    detections: list[PotholeDetection]

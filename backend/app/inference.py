"""Inference-only YOLO26n pothole detector matching YOLLO26_improved.ipynb."""

from __future__ import annotations

import io
import json
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import ExifTags, Image, ImageOps

try:
    import pillow_jxl  # Enables JPEG XL (.jxl) decoding in Pillow
except Exception:
    pass

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except Exception:
    pass

from .config import (
    DEFAULT_CONF,
    EXPECTED_CLASS_NAMES,
    EXPECTED_IMGSZ,
    EXPECTED_TASK,
    MIN_WEIGHTS_BYTES,
)
from .schemas import (
    BoundingBoxPct,
    DetectionBox,
    DetectionSeverity,
    GpsInfo,
    PotholeDetection,
    PredictionResponse,
)


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def confidence_to_severity(confidence: float) -> DetectionSeverity:
    """Deterministic severity calibration from YOLO26n detection confidence."""
    if confidence >= 0.85:
        return "CRITICAL"
    if confidence >= 0.70:
        return "HIGH"
    if confidence >= 0.50:
        return "MEDIUM"
    return "LOW"


def _dms_to_decimal(dms: Any, ref: Any) -> float | None:
    try:
        if len(dms) < 3:
            return None

        def _part_to_float(val: Any) -> float:
            if isinstance(val, tuple):
                return float(val[0]) / float(val[1]) if float(val[1]) != 0 else 0.0
            return float(val)

        degrees = _part_to_float(dms[0])
        minutes = _part_to_float(dms[1])
        seconds = _part_to_float(dms[2])
        decimal = degrees + (minutes / 60.0) + (seconds / 3600.0)
        if ref in ("S", "W", b"S", b"W"):
            decimal = -decimal
        return decimal
    except Exception:
        return None


def extract_gps_coordinates(image_bytes: bytes) -> tuple[float, float] | None:
    """Extract WGS84 EXIF GPS coordinates from image bytes (mirrors notebook logic)."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            exif = img.getexif()
            if not exif:
                return None

            gps_ifd_tag = ExifTags.IFD.GPSInfo if hasattr(ExifTags, "IFD") else 0x8825
            gps_ifd = exif.get_ifd(gps_ifd_tag)
            if not gps_ifd:
                return None

            gps_info: dict[Any, Any] = {}
            for tag, val in gps_ifd.items():
                decoded = ExifTags.GPSTAGS.get(tag, tag)
                gps_info[decoded] = val

        if "GPSLatitude" in gps_info and "GPSLongitude" in gps_info:
            lat = _dms_to_decimal(gps_info["GPSLatitude"], gps_info.get("GPSLatitudeRef", "N"))
            lon = _dms_to_decimal(gps_info["GPSLongitude"], gps_info.get("GPSLongitudeRef", "E"))
            if lat is not None and lon is not None and -90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0:
                return round(lat, 6), round(lon, 6)
    except Exception:
        return None
    return None


def decode_image_bgr(image_bytes: bytes) -> np.ndarray:
    """Decode uploaded image bytes to BGR ndarray, preserving EXIF orientation."""
    if not image_bytes:
        raise ValueError("Uploaded image file is empty.")

    np_buf = np.frombuffer(image_bytes, dtype=np.uint8)
    img_bgr = cv2.imdecode(np_buf, cv2.IMREAD_COLOR)
    if img_bgr is not None:
        return img_bgr

    try:
        with Image.open(io.BytesIO(image_bytes)) as pil_img:
            pil_rgb = ImageOps.exif_transpose(pil_img).convert("RGB")
            return cv2.cvtColor(np.array(pil_rgb), cv2.COLOR_RGB2BGR)
    except Exception as exc:
        raise ValueError(f"Unsupported or corrupted image file: {exc}") from exc


def load_and_validate_yolo_model(
    weights_path: Path,
    metadata_path: Path | None = None,
) -> tuple[Any, dict[str, Any] | None]:
    """Load pre-trained YOLO26n weights once for inference; never triggers training."""
    if not weights_path.exists():
        raise FileNotFoundError(
            f"Trained weights not found at {weights_path}. "
            "Place your Colab-trained best.pt file in backend/models/best.pt."
        )

    file_size = weights_path.stat().st_size
    if file_size < MIN_WEIGHTS_BYTES:
        raise RuntimeError(
            f"Weights file appears truncated/corrupted ({file_size} bytes): {weights_path}"
        )

    from ultralytics import YOLO

    model = YOLO(str(weights_path))
    task = getattr(model, "task", None)
    names = getattr(model, "names", None)
    if task != EXPECTED_TASK or names != EXPECTED_CLASS_NAMES:
        raise RuntimeError(
            f"Incompatible model checkpoint at {weights_path} "
            f"(task={task}, names={names}; expected task={EXPECTED_TASK}, names={EXPECTED_CLASS_NAMES})."
        )

    metadata: dict[str, Any] | None = None
    if metadata_path and metadata_path.exists():
        try:
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        except Exception:
            metadata = None

    return model, metadata


class PotholeDetector:
    """Thread-safe inference wrapper around a single pre-loaded YOLO26n model."""

    def __init__(
        self,
        model: Any,
        weights_path: Path,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        self.model = model
        self.weights_path = weights_path
        self.metadata = metadata
        self._seq_lock = threading.Lock()
        self._counter = 0

    @property
    def device_name(self) -> str:
        try:
            device = getattr(self.model, "device", None)
            return str(device) if device is not None else "cpu"
        except Exception:
            return "cpu"

    def _next_detection_id(self) -> str:
        with self._seq_lock:
            self._counter += 1
            return f"DET-{self._counter:04d}-{uuid.uuid4().hex[:4]}"

    def predict(
        self,
        image_bytes: bytes,
        conf: float = DEFAULT_CONF,
        mission_id: str = "MSN-LIVE",
        fallback_lat: float | None = None,
        fallback_lon: float | None = None,
    ) -> PredictionResponse:
        img_bgr = decode_image_bgr(image_bytes)
        height, width = img_bgr.shape[:2]
        if height <= 0 or width <= 0:
            raise ValueError("Decoded image has invalid dimensions.")

        exif_gps = extract_gps_coordinates(image_bytes)
        if exif_gps is not None:
            lat, lon = exif_gps
            gps_info = GpsInfo(latitude=lat, longitude=lon, source="exif")
        elif (
            fallback_lat is not None
            and fallback_lon is not None
            and -90.0 <= fallback_lat <= 90.0
            and -180.0 <= fallback_lon <= 180.0
        ):
            lat, lon = round(fallback_lat, 6), round(fallback_lon, 6)
            gps_info = GpsInfo(latitude=lat, longitude=lon, source="request")
        else:
            lat, lon = 0.0, 0.0
            gps_info = GpsInfo(latitude=None, longitude=None, source="none")

        t0 = time.perf_counter()
        det_result = self.model.predict(
            source=img_bgr,
            conf=conf,
            imgsz=EXPECTED_IMGSZ,
            verbose=False,
        )[0]
        inference_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        timestamp = utc_now_iso()
        prediction_id = f"PRED-{uuid.uuid4().hex[:10]}"

        boxes_out: list[DetectionBox] = []
        detections_out: list[PotholeDetection] = []

        boxes_obj = getattr(det_result, "boxes", None)
        if boxes_obj is not None and len(boxes_obj) > 0:
            xyxy_arr = boxes_obj.xyxy.cpu().numpy()
            conf_arr = boxes_obj.conf.cpu().numpy()
            cls_arr = boxes_obj.cls.cpu().numpy() if getattr(boxes_obj, "cls", None) is not None else None
            names_map = getattr(self.model, "names", EXPECTED_CLASS_NAMES) or EXPECTED_CLASS_NAMES

            for idx, box in enumerate(xyxy_arr):
                x1, y1, x2, y2 = [float(v) for v in box]
                x1_c = max(0.0, min(float(width), x1))
                y1_c = max(0.0, min(float(height), y1))
                x2_c = max(x1_c, min(float(width), x2))
                y2_c = max(y1_c, min(float(height), y2))

                score = max(0.0, min(1.0, float(conf_arr[idx])))
                cls_id = int(cls_arr[idx]) if cls_arr is not None else 0
                label = str(names_map.get(cls_id, "pothole"))
                severity = confidence_to_severity(score)
                det_id = self._next_detection_id()

                left_pct = round((x1_c / width) * 100.0, 2)
                top_pct = round((y1_c / height) * 100.0, 2)
                width_pct = round(((x2_c - x1_c) / width) * 100.0, 2)
                height_pct = round(((y2_c - y1_c) / height) * 100.0, 2)

                boxes_out.append(
                    DetectionBox(
                        detection_id=det_id,
                        label=label,
                        confidence=round(score, 4),
                        severity=severity,
                        xyxy=[round(x1_c, 2), round(y1_c, 2), round(x2_c, 2), round(y2_c, 2)],
                        pct=BoundingBoxPct(
                            left=left_pct,
                            top=top_pct,
                            width=width_pct,
                            height=height_pct,
                        ),
                    )
                )
                detections_out.append(
                    PotholeDetection(
                        id=det_id,
                        missionId=mission_id or "MSN-LIVE",
                        timestamp=timestamp,
                        latitude=lat,
                        longitude=lon,
                        confidence=round(score, 4),
                        severity=severity,
                    )
                )

        return PredictionResponse(
            prediction_id=prediction_id,
            timestamp=timestamp,
            inference_ms=inference_ms,
            image_width=width,
            image_height=height,
            conf_threshold=conf,
            detection_count=len(boxes_out),
            gps=gps_info,
            boxes=boxes_out,
            detections=detections_out,
        )

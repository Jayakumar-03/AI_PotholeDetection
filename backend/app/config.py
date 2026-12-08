"""Runtime configuration for the HELIOS pothole detection backend."""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BACKEND_DIR / "models"


def _resolve_path(env_name: str, default: Path) -> Path:
    raw = os.getenv(env_name)
    if not raw:
        return default
    candidate = Path(raw)
    return candidate if candidate.is_absolute() else (BACKEND_DIR / candidate)


MODEL_PATH: Path = _resolve_path("HELIOS_MODEL_PATH", MODELS_DIR / "best.pt")
METADATA_PATH: Path = _resolve_path("HELIOS_METADATA_PATH", MODELS_DIR / "model_metadata.json")

EXPECTED_TASK = "detect"
EXPECTED_CLASS_NAMES: dict[int, str] = {0: "pothole"}
EXPECTED_IMGSZ = 640
DEFAULT_CONF = float(os.getenv("HELIOS_DEFAULT_CONF", "0.25"))
MAX_HISTORY = int(os.getenv("HELIOS_MAX_HISTORY", "200"))
MIN_WEIGHTS_BYTES = 1_000_000

"""FastAPI application for HELIOS YOLO26n pothole detection."""

from __future__ import annotations

from collections import deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import (
    DEFAULT_CONF,
    EXPECTED_CLASS_NAMES,
    EXPECTED_IMGSZ,
    EXPECTED_TASK,
    MAX_HISTORY,
    METADATA_PATH,
    MODEL_PATH,
)
from .inference import PotholeDetector, load_and_validate_yolo_model, utc_now_iso
from .schemas import (
    DetectionsListResponse,
    ErrorEnvelope,
    HealthResponse,
    ModelStatusResponse,
    PotholeDetection,
    PredictionResponse,
)


class ApiError(Exception):
    def __init__(self, status_code: int, reason: str, message: str) -> None:
        self.status_code = status_code
        self.reason = reason
        self.message = message
        super().__init__(message)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.detector = None
    app.state.load_error = None
    app.state.detections = deque(maxlen=MAX_HISTORY)

    try:
        model, metadata = load_and_validate_yolo_model(MODEL_PATH, METADATA_PATH)
        app.state.detector = PotholeDetector(model=model, weights_path=MODEL_PATH, metadata=metadata)
    except Exception as exc:
        app.state.load_error = str(exc)

    yield

    app.state.detector = None


app = FastAPI(
    title="HELIOS Pothole Detection API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def handle_api_error(_request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorEnvelope(reason=exc.reason, message=exc.message).model_dump(),
    )


@app.exception_handler(HTTPException)
async def handle_http_exception(_request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorEnvelope(reason="HTTP_ERROR", message=str(exc.detail)).model_dump(),
    )


@app.get("/health", response_model=HealthResponse)
async def health(request: Request) -> HealthResponse:
    loaded = getattr(request.app.state, "detector", None) is not None
    return HealthResponse(
        status="ok" if loaded else "degraded",
        model_loaded=loaded,
        timestamp=utc_now_iso(),
    )


@app.get("/api/v1/model/status", response_model=ModelStatusResponse)
async def model_status(request: Request) -> ModelStatusResponse:
    detector: PotholeDetector | None = getattr(request.app.state, "detector", None)
    if detector is None:
        return ModelStatusResponse(
            loaded=False,
            model_name="yolo26n-pothole",
            weights_file=MODEL_PATH.name,
            task=None,
            classes=None,
            imgsz=EXPECTED_IMGSZ,
            default_conf=DEFAULT_CONF,
            device="none",
            error=getattr(request.app.state, "load_error", "Model not loaded"),
            metadata=None,
        )

    return ModelStatusResponse(
        loaded=True,
        model_name="yolo26n-pothole",
        weights_file=detector.weights_path.name,
        task=getattr(detector.model, "task", EXPECTED_TASK),
        classes=getattr(detector.model, "names", EXPECTED_CLASS_NAMES),
        imgsz=EXPECTED_IMGSZ,
        default_conf=DEFAULT_CONF,
        device=detector.device_name,
        error=None,
        metadata=detector.metadata,
    )


@app.post("/api/v1/predict", response_model=PredictionResponse)
async def predict(
    request: Request,
    file: UploadFile = File(...),
    conf: float = Form(DEFAULT_CONF),
    mission_id: str = Form("MSN-LIVE"),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
) -> PredictionResponse:
    detector: PotholeDetector | None = getattr(request.app.state, "detector", None)
    if detector is None:
        raise ApiError(
            status_code=503,
            reason="MODEL_NOT_LOADED",
            message=getattr(request.app.state, "load_error", None)
            or "Trained YOLO26n model is not loaded.",
        )

    if not (0.01 <= conf <= 0.99):
        raise ApiError(
            status_code=422,
            reason="INVALID_CONFIDENCE",
            message="Confidence threshold must be between 0.01 and 0.99.",
        )

    image_bytes = await file.read()
    try:
        result = detector.predict(
            image_bytes=image_bytes,
            conf=conf,
            mission_id=mission_id.strip() or "MSN-LIVE",
            fallback_lat=latitude,
            fallback_lon=longitude,
        )
    except ValueError as exc:
        raise ApiError(status_code=400, reason="INVALID_IMAGE", message=str(exc)) from exc
    except Exception as exc:
        raise ApiError(status_code=500, reason="INFERENCE_ERROR", message=str(exc)) from exc

    history: deque[PotholeDetection] = request.app.state.detections
    for det in result.detections:
        history.appendleft(det)

    return result


@app.get("/api/v1/detections", response_model=DetectionsListResponse)
async def list_detections(
    request: Request,
    mission_id: str | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
) -> DetectionsListResponse:
    history: deque[PotholeDetection] = getattr(request.app.state, "detections", deque())
    items = list(history)
    if mission_id:
        items = [d for d in items if d.missionId == mission_id]
    return DetectionsListResponse(detections=items[:limit])

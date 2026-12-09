import os
import tempfile
import threading
from typing import List

import cv2
import mediapipe as mp
import numpy as np
import torch
import torch.nn as nn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

SERVICE_DIR = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_PATH = os.path.join(SERVICE_DIR, "sign_recognizer_best.pth")
SEQ_LEN = 60
FEATURE_DIM = 1662
EXPECTED_CLASSES = 24


class SignRecognizer(nn.Module):
    def __init__(self, in_dim: int = FEATURE_DIM, n_cls: int = EXPECTED_CLASSES, hidden: int = 128, drop: float = 0.4):
        super().__init__()
        self.lstm = nn.LSTM(in_dim, hidden, 1, batch_first=True, bidirectional=True)
        self.attn = nn.Linear(hidden * 2, 1)
        self.norm = nn.LayerNorm(hidden * 2)
        self.head = nn.Sequential(
            nn.Linear(hidden * 2, hidden),
            nn.ReLU(),
            nn.Dropout(drop),
            nn.Linear(hidden, n_cls),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        h, _ = self.lstm(x)
        alpha = torch.softmax(self.attn(h).squeeze(-1), 1)
        ctx = (h * alpha.unsqueeze(-1)).sum(1)
        return self.head(self.norm(ctx))


def sample_n(frames: list, n: int = SEQ_LEN) -> list:
    if not frames:
        raise ValueError("No frames read from video")
    idx = np.linspace(0, len(frames) - 1, n).round().astype(int)
    return [frames[i] for i in idx]


def extract_all_keypoints(res) -> np.ndarray:
    """Exact raw MediaPipe Holistic 1662-dim extractor matching Insignia Cell 12."""
    pose = (
        np.array([[l.x, l.y, l.z, l.visibility] for l in res.pose_landmarks.landmark]).flatten()
        if res.pose_landmarks
        else np.zeros(33 * 4)
    )
    face = (
        np.array([[l.x, l.y, l.z] for l in res.face_landmarks.landmark]).flatten()
        if res.face_landmarks
        else np.zeros(468 * 3)
    )
    lh = (
        np.array([[l.x, l.y, l.z] for l in res.left_hand_landmarks.landmark]).flatten()
        if res.left_hand_landmarks
        else np.zeros(21 * 3)
    )
    rh = (
        np.array([[l.x, l.y, l.z] for l in res.right_hand_landmarks.landmark]).flatten()
        if res.right_hand_landmarks
        else np.zeros(21 * 3)
    )
    return np.concatenate([pose, face, lh, rh]).astype(np.float32)


app = FastAPI(title="SignSpeak Medical ISL (24-Class) Inference Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MedicalPredictResponse(BaseModel):
    label: str
    class_index: int
    confidence: float
    top_k: List[dict]
    frames_read: int


device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
if not os.path.isfile(WEIGHTS_PATH):
    raise FileNotFoundError(f"Medical ISL checkpoint not found at {WEIGHTS_PATH}")

ckpt = torch.load(WEIGHTS_PATH, map_location=device, weights_only=False)
classes: List[str] = list(ckpt["classes"])
if len(classes) != EXPECTED_CLASSES:
    raise ValueError(f"Expected {EXPECTED_CLASSES} classes, got {len(classes)}")
if ckpt["state_dict"]["head.3.weight"].shape[0] != EXPECTED_CLASSES:
    raise ValueError("Checkpoint output layer does not match 24 classes")

model = SignRecognizer(FEATURE_DIM, len(classes)).to(device)
model.load_state_dict(ckpt["state_dict"])
model.eval()

mp_holistic = mp.solutions.holistic
_infer_lock = threading.Lock()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "device": str(device),
        "model": "SignSpeak Medical ISL Bi-LSTM + Soft-Attention (24 Classes)",
        "checkpoint": "sign_recognizer_best.pth",
        "num_classes": len(classes),
        "seq_len": SEQ_LEN,
        "feature_dim": FEATURE_DIM,
        "classes": classes,
    }


def predict_video_file(video_path: str, top_k: int = 3) -> MedicalPredictResponse:
    cap = cv2.VideoCapture(video_path)
    frames = []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(frame)
    cap.release()

    frames_read = len(frames)
    if frames_read == 0:
        raise ValueError("No frames read from video")

    sampled = sample_n(frames, SEQ_LEN)

    with _infer_lock:
        kps = []
        with mp_holistic.Holistic(
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5,
        ) as holo:
            for frm in sampled:
                rgb = cv2.cvtColor(frm, cv2.COLOR_BGR2RGB)
                res = holo.process(rgb)
                kps.append(extract_all_keypoints(res))

        seq = torch.from_numpy(np.stack(kps)).unsqueeze(0).to(device)
        with torch.no_grad():
            probs = torch.softmax(model(seq), dim=1)[0].cpu().numpy()

    k = max(1, min(top_k, len(classes)))
    top_indices = np.argsort(probs)[::-1][:k]
    top_k_list = [
        {
            "label": classes[int(idx)],
            "class_index": int(idx),
            "confidence": float(probs[int(idx)]),
        }
        for idx in top_indices
    ]
    best = top_k_list[0]
    print(
        f"[Medical-ISL] frames_read={frames_read} -> {best['label']} ({best['confidence']:.3f})",
        flush=True,
    )
    return MedicalPredictResponse(
        label=best["label"],
        class_index=best["class_index"],
        confidence=best["confidence"],
        top_k=top_k_list,
        frames_read=frames_read,
    )


@app.post("/predict_video", response_model=MedicalPredictResponse)
async def predict_video(file: UploadFile = File(...)):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty video upload")

    suffix = os.path.splitext(file.filename or "clip.webm")[1] or ".webm"
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name
        return predict_video_file(tmp_path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8003)

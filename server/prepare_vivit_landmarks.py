"""
Extract MediaPipe Hand (Left + Right = 84) & Pose (44) landmarks from the Kaggle
`kaushikyh/indian-sign-language-words-with-landmarks` (ProcessedData_vivit) dataset.

Improvements over v1:
  - Upscales 224x224 frames 2x (448x448) so MediaPipe HandLandmarker detects hands reliably.
  - Tracks both Left and Right hands explicitly by handedness (84 floats).
  - Normalizes all (x, y) coordinates relative to the shoulder midpoint and shoulder width
    so predictions are invariant to camera distance and framing.

Outputs `server/data/isl_76_landmarks.npz`:
  - hands84: (N, T, 84) float32
  - pose44:  (N, T, 44) float32
  - has_hand: (N, T) bool
  - labels:  (N,) int64
  - class_names: (76,) str
"""

import os
import sys
import time
import urllib.request
from multiprocessing import Pool
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

SEQ_LEN = 16
NUM_WORKERS = 6

DATASET_ROOT = os.path.join(
    os.path.expanduser("~"),
    ".cache",
    "kagglehub",
    "datasets",
    "kaushikyh",
    "indian-sign-language-words-with-landmarks",
    "versions",
    "1",
    "ProcessedData_vivit",
)

CACHE_DIR = os.path.join(os.path.expanduser("~"), ".cache", "mediapipe_tasks")
HAND_TASK = os.path.join(CACHE_DIR, "hand_landmarker.task")
POSE_TASK = os.path.join(CACHE_DIR, "pose_landmarker_lite.task")
OUT_PATH = os.path.join(os.path.dirname(__file__), "data", "isl_76_landmarks.npz")

_hand_det = None
_pose_det = None


def ensure_task_models():
    os.makedirs(CACHE_DIR, exist_ok=True)
    if not os.path.exists(HAND_TASK):
        urllib.request.urlretrieve(
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            HAND_TASK,
        )
    if not os.path.exists(POSE_TASK):
        urllib.request.urlretrieve(
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
            POSE_TASK,
        )


def _init_worker():
    global _hand_det, _pose_det
    _hand_det = vision.HandLandmarker.create_from_options(
        vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=HAND_TASK),
            running_mode=vision.RunningMode.IMAGE,
            num_hands=2,
            min_hand_detection_confidence=0.2,
        )
    )
    _pose_det = vision.PoseLandmarker.create_from_options(
        vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=POSE_TASK),
            running_mode=vision.RunningMode.IMAGE,
            num_poses=1,
            min_pose_detection_confidence=0.2,
        )
    )


def _get_body_frame(pose_landmarks):
    """Returns (cx, cy, scale) from left (11) & right (12) shoulders."""
    if not pose_landmarks or len(pose_landmarks) <= 12:
        return 0.5, 0.5, 0.25
    ls = pose_landmarks[11]
    rs = pose_landmarks[12]
    cx = (ls.x + rs.x) * 0.5
    cy = (ls.y + rs.y) * 0.5
    scale = float(np.hypot(ls.x - rs.x, ls.y - rs.y))
    return cx, cy, max(scale, 0.1)


def _extract_hands84(hand_result, cx, cy, scale):
    feat = np.zeros(84, dtype=np.float32)
    if not hand_result or not hand_result.hand_landmarks:
        return feat, False

    for idx, lms in enumerate(hand_result.hand_landmarks[:2]):
        label = "Left"
        if hand_result.handedness and idx < len(hand_result.handedness) and hand_result.handedness[idx]:
            label = hand_result.handedness[idx][0].category_name
        offset = 0 if label == "Left" else 42
        for i, pt in enumerate(lms[:21]):
            feat[offset + i * 2] = (pt.x - cx) / scale
            feat[offset + i * 2 + 1] = (pt.y - cy) / scale
    return feat, True


def _extract_pose44(pose_landmarks, cx, cy, scale):
    feat = np.zeros(44, dtype=np.float32)
    if not pose_landmarks:
        return feat
    count = min(22, len(pose_landmarks))
    for i in range(count):
        feat[i * 2] = (pose_landmarks[i].x - cx) / scale
        feat[i * 2 + 1] = (pose_landmarks[i].y - cy) / scale
    for i in range(count, 22):
        feat[i * 2] = (pose_landmarks[0].x - cx) / scale
        feat[i * 2 + 1] = (pose_landmarks[0].y - cy) / scale
    return feat


def _process_video(args):
    video_path, label_idx = args
    cap = cv2.VideoCapture(video_path)
    frames = []
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        frames.append(frame)
    cap.release()

    hands84_seq = np.zeros((SEQ_LEN, 84), dtype=np.float32)
    pose44_seq = np.zeros((SEQ_LEN, 44), dtype=np.float32)
    has_hand_seq = np.zeros(SEQ_LEN, dtype=bool)

    if not frames:
        return hands84_seq, pose44_seq, has_hand_seq, label_idx

    indices = np.linspace(0, len(frames) - 1, SEQ_LEN, dtype=int)
    for t, idx in enumerate(indices):
        upscaled = cv2.resize(frames[idx], (448, 448), interpolation=cv2.INTER_CUBIC)
        rgb = cv2.cvtColor(upscaled, cv2.COLOR_BGR2RGB)
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)

        pr = _pose_det.detect(mp_img)
        pose_lms = pr.pose_landmarks[0] if pr.pose_landmarks else None
        cx, cy, scale = _get_body_frame(pose_lms)

        hr = _hand_det.detect(mp_img)
        h84, has_h = _extract_hands84(hr, cx, cy, scale)

        hands84_seq[t] = h84
        pose44_seq[t] = _extract_pose44(pose_lms, cx, cy, scale)
        has_hand_seq[t] = has_h

    return hands84_seq, pose44_seq, has_hand_seq, label_idx


def main():
    if not os.path.isdir(DATASET_ROOT):
        print(f"ERROR: Dataset not found at {DATASET_ROOT}", file=sys.stderr)
        sys.exit(1)

    ensure_task_models()
    class_names = sorted(
        d for d in os.listdir(DATASET_ROOT) if os.path.isdir(os.path.join(DATASET_ROOT, d))
    )
    tasks = []
    for label_idx, cls in enumerate(class_names):
        cls_dir = os.path.join(DATASET_ROOT, cls)
        for fname in sorted(os.listdir(cls_dir)):
            if fname.lower().endswith((".mov", ".mp4", ".avi")):
                tasks.append((os.path.join(cls_dir, fname), label_idx))

    n = len(tasks)
    print(f"Found {n} videos across {len(class_names)} classes. Extracting upscaled (448x448) two-hand + pose landmarks...", flush=True)
    t0 = time.time()

    hands84_all = np.zeros((n, SEQ_LEN, 84), dtype=np.float32)
    pose44_all = np.zeros((n, SEQ_LEN, 44), dtype=np.float32)
    has_hand_all = np.zeros((n, SEQ_LEN), dtype=bool)
    labels_all = np.zeros(n, dtype=np.int64)

    with Pool(processes=NUM_WORKERS, initializer=_init_worker) as pool:
        for i, res in enumerate(pool.imap(_process_video, tasks, chunksize=8)):
            h84, p44, hh, lbl = res
            hands84_all[i] = h84
            pose44_all[i] = p44
            has_hand_all[i] = hh
            labels_all[i] = lbl
            if (i + 1) % 100 == 0 or (i + 1) == n:
                print(f"  Processed {i + 1}/{n} ({time.time() - t0:.1f}s)", flush=True)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    np.savez_compressed(
        OUT_PATH,
        hands84=hands84_all,
        pose44=pose44_all,
        has_hand=has_hand_all,
        labels=labels_all,
        class_names=np.array(class_names),
    )
    print(f"Saved dataset to {OUT_PATH} in {time.time() - t0:.1f}s", flush=True)
    print(f"Frames with hand detected: {has_hand_all.mean() * 100:.1f}%", flush=True)
    print(f"Videos with >=1 hand detected: {(has_hand_all.sum(axis=1) > 0).mean() * 100:.1f}%", flush=True)


if __name__ == "__main__":
    main()

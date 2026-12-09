# SignSpeak — Real-Time ISL Sign-to-Speech Video Calling System

> **Engineering Design & Innovation (EDI) Project**  
> Peer-to-peer WebRTC video calling application with in-browser 10-sign TensorFlow.js recognition, an optional 24-class SignSpeak Medical ISL PyTorch service, Text-to-Speech (TTS), and Speech-to-Text (STT) live captions.

---

## Project Structure

```text
Sign-Talk-main/
├── frontend/               # React 18 + Vite web app
│   ├── src/
│   │   ├── components/     # VideoTile, Header, ProfileMenu, PermissionPrompt, etc.
│   │   ├── ml/             # MediaPipe, TF.js classifier, Medical ISL adapter, speech engine
│   │   ├── pages/          # Landing, Auth, Dashboard, CameraPreview, Room, DataCollector
│   │   └── webrtc/         # Signaling client & WebRTC peer connection hooks
│   └── tests/              # Frontend unit tests
├── server/                 # Backend services
│   ├── index.js            # Node.js + Express + Socket.IO signaling server (:5000)
│   └── medical-isl/        # Local FastAPI service for 24-class Medical ISL Bi-LSTM (:8003)
│       ├── inference_service.py
│       ├── sign_recognizer_best.pth
│       └── tests/
```

---

## Recognition Modes

1. **TF.js (10 Static Signs — Default, 100% In-Browser):**
   - Uses `@mediapipe/tasks-vision` (`HandLandmarker`) + a 63-D normalized MLP trained in-browser.
   - Supported signs: `HELLO`, `YES`, `NO`, `THANK YOU`, `PLEASE`, `HELP`, `SORRY`, `STOP`, `GOOD`, `LOVE`.
2. **Medical ISL (24 Signs — Clip-Based Local PyTorch Service):**
   - Records a ~2s webcam clip, uniformly samples 60 frames, extracts 1,662 MediaPipe Holistic features per frame, and runs `SignRecognizer` (Bi-LSTM + Soft-Attention).
   - Supported 24 classes: `Baby`, `Bill`, `Boy`, `Brother`, `cold`, `Daughter`, `Deaf`, `Doctor`, `dry`, `Family`, `Father`, `Girl`, `healthy`, `Heavy`, `High`, `Hospital`, `Medicine`, `Money`, `Mother`, `Patient`, `sick`, `Sister`, `Son`, `Weak`.
   - Attribution: `exotic123567/Insignia` (MIT) and `INCLUDE 24 Medical Modified` / `INCLUDE-50` (CC-BY 4.0, Sridhar et al., Zenodo 4010759).

---

## Getting Started

### 1. Prerequisites
- **Node.js** (v18+)
- **Python 3.10** with `server/medical-isl/requirements.txt` + `fastapi`, `uvicorn`, `python-multipart`
- A modern browser (Chrome / Edge) with webcam and microphone permissions

### 2. Start the Signaling Server
```powershell
cd server
npm install
npm start
```
Runs on `http://localhost:5000`.

### 3. Start the Medical ISL Python Service (24-Class Medical ISL)
```powershell
python server\medical-isl\inference_service.py
```
Runs on `http://127.0.0.1:8003` (proxied at `/medical-api` by Vite).

### 4. Start the Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `https://localhost:5173` in your browser.

---

## Tests & Build

```powershell
# Frontend unit tests & production build
cd frontend
npm test
npm run build

# Medical ISL Python service unit tests
python -m unittest discover -s server\medical-isl\tests -v
```

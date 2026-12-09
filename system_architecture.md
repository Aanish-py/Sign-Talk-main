# SignSpeak: System Architecture & Design Document

SignSpeak is a real-time, peer-to-peer accessible video communication platform designed to translate Indian Sign Language (ISL) gestures into spoken words and convert spoken speech into live captions.

---

## 1. System Topology & Three Main Component Layers

The platform is structured into **three distinct execution layers**:

```
+-----------------------------------------------------------------------------------+
| 1. CLIENT BROWSER SIDE (Vite + React 18)                                           |
|  - Camera Stream & Canvas HUD Overlay                                              |
|  - MediaPipe WASM Vision Tasks (HandLandmarker & PoseLandmarker)                  |
|  - Landmark Normalization Engine (63/42/44 feature vector generation)              |
|  - Temporal Gesture Smoother (Sliding window agreement filtering)                 |
|  - Speech Synthesis (TTS) & Speech Recognition (STT)                              |
|  - WebRTC Peer Connection (RTCPeerConnection & RTCDataChannel)                    |
+-----------------------------------------------------------------------------------+
                   |                                       |
     HTTP/REST /predict (Port 5001)         Socket.IO Signaling (Port 5000)
                   v                                       v
+------------------------------------+   +------------------------------------------+
| 2. SERVER 1: PYTORCH ML SERVER     |   | 3. SERVER 2: WEBRTC SIGNALING SERVER     |
| (Python 3 + Flask + PyTorch)       |   | (Node.js + Express + Socket.IO)          |
|  - ISLTransformer Neural Network   |   |  - Room Management & Peer Maps           |
|  - Dual Embedding Layers           |   |  - WebRTC Offer/Answer/ICE Relay         |
|  - 114 ISL Softmax Classification  |   |  - Chat & Fallback Event Broadcasting    |
+------------------------------------+   +------------------------------------------+
```

---

### Layer 1: Client Browser Side (React Frontend)
* **Framework**: React 18, Vite 5, Vanilla CSS Design System
* **Core Responsibilities**:
  1. **Video Stream Processing**: Captures 60 FPS webcam feed and synchronizes canvas overlays.
  2. **Landmark Extraction**: Runs MediaPipe WASM vision tasks in the browser thread using WebGL/GPU delegates.
  3. **Feature Vector Normalization**: Converts raw pixel coordinates into translation-invariant, scale-normalized vectors:
     - `handVector`: 42 floats ($21 \text{ keypoints} \times (x,y)$)
     - `poseVector`: 44 floats ($22 \text{ upper body keypoints} \times (x,y)$)
     - `normalizedVector`: 63 floats ($21 \text{ 3D keypoints} \times (x,y,z)$ wrist-relative $[-1, 1]$)
  4. **Temporal Anti-Flicker Smoother**: Filters frame-by-frame model jitter using a 5-frame agreement buffer (`GestureSmoother`).
  5. **Audio Translation Engine**: Triggers `SpeechSynthesisUtterance` when signs are confirmed and executes `webkitSpeechRecognition` for live captions.
  6. **WebRTC Mesh Connection**: Manages P2P video/audio tracks and DataChannels (`RTCDataChannel`).

---

### Layer 2: Server 1 — PyTorch ML Inference Server
* **Tech Stack**: Python 3.10+, PyTorch, Flask, Flask-CORS, NumPy
* **Port**: `5001`
* **Core Responsibilities**:
  1. **Neural Network Architecture**: `ISLTransformer` (Attention Transformer Encoder + Multi-layer Classifier).
  2. **Dual Embedding Pipeline**:
     - `hand_embd`: 3-layer MLP (`Linear(42→42→126→126)`)
     - `pose_embd`: 4-layer MLP (`Linear(44→44→126→126→126)`)
  3. **Self-Attention Sub-Layer**: Computes multi-head attention weights across fused landmark embeddings.
  4. **Classification Output**: 114 Softmax class probabilities mapping to ISL vocabulary glosses.

---

### Layer 3: Server 2 — Node.js WebRTC Signaling Server
* **Tech Stack**: Node.js, Express, Socket.IO
* **Port**: `5000`
* **Core Responsibilities**:
  1. **Room Lifecycle Management**: Manages active meeting room IDs and user role mappings (`deaf`, `hearing`, `unified`).
  2. **Signaling Exchange**: Relays WebRTC `offer`, `answer`, and `ice-candidate` JSON payloads between P2P peers.
  3. **DataChannel Fallback**: Relays sign events, speech captions, and text chat messages over Socket.IO if WebRTC DataChannel connection fails.

---

## 2. Feature & Technology Matrix

| Feature | Primary Technology | Execution Location | Function |
| :--- | :--- | :--- | :--- |
| **3D Hand Tracking** | MediaPipe Tasks Vision (`HandLandmarker`) | Client Browser (WASM/GPU) | Detects 21 3D hand landmarks per frame |
| **Upper-Body Pose Tracking** | MediaPipe Tasks Vision (`PoseLandmarker`) | Client Browser (WASM/GPU) | Detects 33 body pose points (22 upper body features) |
| **Sign Inference Engine** | PyTorch + Flask (`ISLTransformer`) | Python ML Server (Port 5001) | Classifies landmark vectors into 114 ISL signs |
| **Anti-Flicker Filter** | `GestureSmoother` (Custom JS) | Client Browser | 5-frame sliding window stability filter |
| **Sign Voicing (TTS)** | Web Speech API (`SpeechSynthesis`) | Client Browser | Speaks confirmed sign names aloud |
| **Live Captions (STT)** | Web Speech API (`SpeechRecognition`) | Client Browser | Transcribes spoken voice to on-screen captions |
| **P2P Video Call** | WebRTC (`RTCPeerConnection`) | Peer-to-Peer Direct Stream | Transmits encrypted HD video/audio streams |
| **P2P Data Channel** | WebRTC (`RTCDataChannel`) | Peer-to-Peer Direct Stream | Transmits low-latency sign & text messages |
| **Signaling & Rooms** | Node.js + Socket.IO | Node Server (Port 5000) | Handles room setup and connection handshake |

---

## 3. End-to-End User Flow & Data Pipeline

```mermaid
flowchart TD
    A[User opens SignSpeak Web App] --> B[Grant Camera & Microphone Permissions]
    B --> C{Select Application View}
    
    C -->|Live Studio| D[Initialize MediaPipe WASM Trackers]
    C -->|Meeting Room| E[Connect to Signaling Server Socket.IO :5000]
    
    E --> F[Join Room & Exchange WebRTC Offer/Answer/ICE]
    F --> G[Establish Direct P2P Video/Audio & DataChannel Connection]
    
    D --> H[Webcam Frame Captured @ 60 FPS]
    G --> H
    
    H --> I[MediaPipe Hand & Pose Landmarker Detection]
    I --> J[Extract 42 Hand & 44 Pose Landmark Coordinates]
    
    J --> K[POST /predict to PyTorch ML Server :5001]
    K --> L[ISLTransformer Computes 114 Class Softmax Probabilities]
    
    L --> M[Return Predicted signId & Confidence Score to Frontend]
    M --> N[Pass Prediction to Temporal GestureSmoother]
    
    N --> O{Is Sign Stable for 5 Frames?}
    O -->|No| P[Update Live Recognition HUD Toast]
    O -->|Yes| Q[Trigger Confirmed Sign Action]
    
    Q --> R[Speak Sign Aloud via Text-to-Speech API]
    Q --> S[Transmit Sign across WebRTC DataChannel to Peer]
    
    T[Hearing Peer Speaks into Microphone] --> U[Web Speech STT Transcribes Spoken Voice]
    U --> V[Display Live Floating Subtitles & Send to Peer]
```

---

## 4. Key Sequence Designs

### A. Real-Time Sign Recognition Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Cam as Webcam Stream
    participant MP as MediaPipe (Client)
    participant ML as PyTorch Server (:5001)
    participant GS as GestureSmoother (Client)
    participant TTS as Web Speech TTS Engine
    participant Peer as Remote WebRTC Peer

    Cam->>MP: Process Frame (60 FPS)
    MP->>MP: Extract Hand (42) & Pose (44) Landmarks
    MP->>ML: POST /predict { handVector, poseVector }
    ML->>ML: ISLTransformer Forward Pass (Softmax 114)
    ML-->>MP: Return { signId, label, confidence }
    MP->>GS: process(prediction)
    alt Sign achieves temporal stability
        GS->>TTS: speak(confirmedSign.ttsText)
        GS->>Peer: RTCDataChannel.send(confirmedSign)
    else Unstable frame
        GS->>GS: Buffer frame in sliding window
    end
```

### B. WebRTC Peer-to-Peer Connection Sequence

```mermaid
sequenceDiagram
    autonumber
    participant PeerA as Peer A (Initiator)
    participant Sig as Node Signaling Server (:5000)
    participant PeerB as Peer B (Receiver)

    PeerA->>Sig: join-room { roomId, role: 'deaf' }
    PeerB->>Sig: join-room { roomId, role: 'hearing' }
    Sig-->>PeerA: user-connected { peerB_socketId }
    PeerA->>PeerA: Create RTCPeerConnection & DataChannel
    PeerA->>Sig: offer { targetSocketId, sdp }
    Sig-->>PeerB: offer { senderSocketId, sdp }
    PeerB->>PeerB: Set Remote Description & Create Answer
    PeerB->>Sig: answer { targetSocketId, sdp }
    Sig-->>PeerA: answer { senderSocketId, sdp }
    PeerA->>Sig: ice-candidate { candidate }
    Sig-->>PeerB: ice-candidate { candidate }
    Note over PeerA,PeerB: Direct P2P WebRTC Video, Audio & DataChannel Established
```

---

## 5. Security, Privacy & Performance Specifications

1. **Client-Side Privacy**: Raw camera frames never leave the user's browser. Only numeric 2D keypoint vectors ($x, y$) are sent for inference.
2. **Encrypted Media**: All WebRTC video and audio streams are encrypted end-to-end via **SRTP/DTLS**.
3. **Latency Target**:
   - Landmark extraction: ~12-18 ms (GPU delegate)
   - PyTorch Inference: ~8-14 ms (CPU)
   - Total Interpretation Pipeline: `< 40 ms` (Real-time).

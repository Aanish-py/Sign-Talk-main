# SignSpeak: Detailed Feature Breakdown & WebRTC Deep Dive

This document provides an in-depth technical explanation of every core feature in the SignSpeak platform and a complete deep dive into how **WebRTC (Web Real-Time Communication)** functions.

---

## 1. Detailed Technical Breakdown of Every Feature

### Feature 1: Real-Time 3D Hand & Pose Landmark Tracking
* **Tech Stack**: `@mediapipe/tasks-vision` (WebAssembly + WebGL GPU delegate).
* **How It Works**:
  1. The browser captures 60 FPS raw video frames from `navigator.mediaDevices.getUserMedia()`.
  2. Each frame is passed to `HandLandmarker.detectForVideo()` and `PoseLandmarker.detectForVideo()`.
  3. MediaPipe processes the image using a convolutional neural network compiled to WASM.
  4. Returns 21 3D hand keypoints (wrist, knuckles, finger joints, tips) and 33 body pose keypoints.
  5. Coordinates are rendered onto an HTML5 2D `<canvas>` layer positioned directly over the video element.

---

### Feature 2: Landmark Vector Normalization Engine
* **Tech Stack**: [landmarkNormalizer.js](file:///c:/Users/Lenovo/Desktop/Sign-Talk-main/frontend/src/ml/landmarkNormalizer.js)
* **How It Works**:
  1. **Translation Invariance**: Subtracts landmark 0 (Wrist $(x_0, y_0, z_0)$) from all 21 hand landmarks so coordinates remain identical regardless of where the hand is positioned on screen.
  2. **Scale Invariance**: Calculates the maximum Euclidean distance $d_{\max}$ from the wrist to any fingertip and divides all coordinates by $d_{\max}$.
  3. **Outputs Three Feature Arrays**:
     - `handVector`: 42 values ($21 \text{ points} \times 2\text{D } (x,y)$)
     - `poseVector`: 44 values ($22 \text{ points} \times 2\text{D } (x,y)$)
     - `normalizedVector`: 63 values ($21 \text{ points} \times 3\text{D } (x,y,z)$ bounded in $[-1.0, 1.0]$)

---

### Feature 3: PyTorch ISL Transformer Model Inference
* **Tech Stack**: PyTorch, Flask, Python 3, [ml_server.py](file:///c:/Users/Lenovo/Desktop/Sign-Talk-main/server/ml_server.py)
* **How It Works**:
  1. Client sends `POST /predict` containing `{ vector, handVector, poseVector }`.
  2. Server converts inputs to PyTorch tensors `hand_t` $(1, 42)$ and `pose_t` $(1, 44)$.
  3. `hand_embd` and `pose_embd` MLPs project keypoints into 126-dimensional embeddings.
  4. Fused embeddings pass through `SelfAttention` transformer layer and 4-layer residual final MLP.
  5. The `convert` layer computes Softmax activation over 114 ISL output classes, returning top `signId` and confidence percentage.

---

### Feature 4: Temporal Anti-Flicker Filter (`GestureSmoother`)
* **Tech Stack**: [gestureSmoother.js](file:///c:/Users/Lenovo/Desktop/Sign-Talk-main/frontend/src/ml/gestureSmoother.js)
* **How It Works**:
  1. Camera frames produce raw predictions that can flicker rapidly due to motion blur.
  2. `GestureSmoother` maintains a 5-frame sliding window buffer.
  3. Evaluates mode agreement ratio: if the same sign prediction occurs in at least 40% of recent frames with $> 15\%$ confidence, it locks stability.
  4. Only triggers downstream speech actions when temporal stability is achieved, eliminating false triggers.

---

### Feature 5: Two-Way Audio Translation (TTS & STT)
* **Tech Stack**: Web Speech API (`SpeechSynthesis` & `webkitSpeechRecognition`), [speechEngine.js](file:///c:/Users/Lenovo/Desktop/Sign-Talk-main/frontend/src/ml/speechEngine.js)
* **How It Works**:
  - **Text-to-Speech (TTS)**: Confirmed signs instantiate `SpeechSynthesisUtterance(text)` and speak the sign name aloud through the device speaker.
  - **Speech-to-Text (STT)**: `STTService` listens to spoken voice via the microphone, streaming interim speech in blue italics and logging completed sentences to live captions.

---

### Feature 6: Pre-Call Lobby & Role Selection
* **Tech Stack**: [Lobby.jsx](file:///c:/Users/Lenovo/Desktop/Sign-Talk-main/frontend/src/pages/Lobby.jsx)
* **How It Works**:
  1. Previews webcam and microphone before entering meeting.
  2. Allows choosing a role:
     - **Signer (Deaf/HOH)**: Enables camera, hand tracking, and TTS audio output.
     - **Speaker (Hearing)**: Enables microphone and live STT caption generation.
     - **Unified**: Enables both features simultaneously.
  3. Seamlessly passes initialized media streams to `Room.jsx` without stopping camera tracks.

---

## 2. In-Depth Guide: How WebRTC Works

**WebRTC (Web Real-Time Communication)** is an open standard that enables web browsers to establish direct, peer-to-peer (P2P) connections for streaming HD video, audio, and arbitrary data without passing media through a central server.

```
+-------------------------------------------------------------------------------+
|                             STUN SERVER (Google)                              |
|                   Finds Public IP:Port (NAT Traversal)                       |
+-------------------------------------------------------------------------------+
                   ^                                       ^
        1. Discover Public IP                   1. Discover Public IP
                   |                                       |
+----------------------+   2. SDP Offer/Answer    +----------------------+
|   PEER A (Signer)    |------------------------->|   PEER B (Speaker)   |
|                      |   via Node Signaling     |                      |
|                      |       (Port 5000)        |                      |
|                      |<-------------------------|                      |
|                      |   3. ICE Candidates      |                      |
+----------------------+                          +----------------------+
           ||                                                ||
           ||================================================||
           ||    4. DIRECT P2P ENCRYPTED MEDIA & DATA        ||
           ||       - Encrypted Video/Audio (SRTP/DTLS)      ||
           ||       - Real-Time Sign DataChannel (SCTP)      ||
           ||================================================||
```

---

### The 4 Main Steps of WebRTC Connection

#### Step 1: Media Capture (`getUserMedia`)
Each browser obtains access to local hardware media devices:
```javascript
const localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
```

---

#### Step 2: Signaling & SDP Exchange (Session Description Protocol)
Browsers cannot talk directly to each other initially because they do not know each other's IP addresses or network capabilities. They use a **Signaling Server** (Node.js + Socket.IO on Port 5000) to exchange metadata.

1. **SDP Offer**: Peer A creates a description of its codecs, resolutions, and media capabilities:
   ```javascript
   const pc = new RTCPeerConnection(RTC_CONFIG);
   const offer = await pc.createOffer();
   await pc.setLocalDescription(offer);
   socket.emit('offer', { sdp: offer, targetSocketId });
   ```
2. **SDP Answer**: Peer B receives Peer A's offer, sets it as remote description, creates an answer, and sends it back:
   ```javascript
   await pc.setRemoteDescription(new RTCSessionDescription(offer));
   const answer = await pc.createAnswer();
   await pc.setLocalDescription(answer);
   socket.emit('answer', { sdp: answer, targetSocketId });
   ```

---

#### Step 3: NAT Traversal & ICE Candidate Discovery (STUN Servers)
Most devices sit behind routers/firewalls (NAT). Devices use **STUN (Session Traversal Utilities for NAT)** servers (Google STUN: `stun:stun.l.google.com:19302`) to discover their public IP address and port mapping.

1. As `RTCPeerConnection` initializes, it discovers **ICE Candidates** (Interactive Connectivity Establishment):
   ```javascript
   pc.onicecandidate = (event) => {
     if (event.candidate) {
       socket.emit('ice-candidate', { candidate: event.candidate });
     }
   };
   ```
2. Peers exchange ICE candidates via the signaling server until a direct network path is verified.

---

#### Step 4: Direct P2P Media & Data Channel Streaming
Once SDP and ICE candidate negotiation succeeds, the signaling server steps back:

1. **Media Stream**: Audio and Video tracks stream directly between Peer A and Peer B over **SRTP (Secure Real-time Transport Protocol)** encrypted via **DTLS**.
   ```javascript
   pc.ontrack = (event) => {
     remoteVideoElement.srcObject = event.streams[0];
   };
   ```
2. **RTCDataChannel**: A ultra-low latency data pipe running over **SCTP**:
   ```javascript
   // Initiator creates data channel
   const dataChannel = pc.createDataChannel('signspeak-channel');
   dataChannel.send(JSON.stringify({ type: 'sign-event', data: confirmedSign }));
   ```

---

## 3. WebRTC Call Lifecycle State Diagram

```
[Disconnected] ─── Join Room ───> [Signaling]
                                       │
                                   Receive Offer
                                       │
                                       ▼
[Connected (P2P)] <── ICE Match ── [Connecting]
       │
   Call Ended
       │
       ▼
[Disconnected]
```

---

## 4. Fallback Architecture in SignSpeak

If strict corporate firewalls block WebRTC DataChannels:
1. `sendSign()` checks `dataChannelRef.current.readyState === 'open'`.
2. If open $\rightarrow$ sends directly via **P2P RTCDataChannel**.
3. If blocked $\rightarrow$ automatically falls back to **Socket.IO Signaling Relay** (`socket.emit('sign-event')`).

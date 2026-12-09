"""
Train a 76-class Indian Sign Language (ISL) sequence model on body-normalized
two-hand (84) + pose (44) MediaPipe landmarks extracted from
`kaushikyh/indian-sign-language-words-with-landmarks` (ProcessedData_vivit).

Saves the trained checkpoint (weights + class_names + config) to `server/model.pt`.
"""

import os
import time
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import StratifiedShuffleSplit

DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "isl_76_landmarks.npz")
MODEL_OUT = os.path.join(os.path.dirname(__file__), "model.pt")

SEED = 42
BATCH_SIZE = 32
EPOCHS = 120
LR = 1.5e-3


def set_seed(seed=SEED):
    np.random.seed(seed)
    torch.manual_seed(seed)


class ISLSequenceModel(nn.Module):
    """
    Temporal Bi-GRU + Attention Pooling model for 76-class ISL recognition.
    Accepts body-normalized hands84 (B, T, 84) and pose44 (B, T, 44).
    """

    def __init__(self, num_classes=76, d_model=128, dropout=0.3):
        super().__init__()
        self.num_classes = num_classes
        # 128 static coords (84 hands + 44 pose) + 128 temporal velocity deltas = 256
        self.input_proj = nn.Sequential(
            nn.Linear(256, d_model),
            nn.LayerNorm(d_model),
            nn.GELU(),
            nn.Dropout(dropout),
        )
        self.gru = nn.GRU(
            input_size=d_model,
            hidden_size=d_model,
            num_layers=2,
            batch_first=True,
            bidirectional=True,
            dropout=dropout,
        )
        self.attn_weights = nn.Sequential(
            nn.Linear(d_model * 2, 64),
            nn.Tanh(),
            nn.Linear(64, 1),
        )
        self.classifier = nn.Sequential(
            nn.LayerNorm(d_model * 2),
            nn.Dropout(dropout),
            nn.Linear(d_model * 2, d_model),
            nn.GELU(),
            nn.Dropout(dropout * 0.5),
            nn.Linear(d_model, num_classes),
        )

    def forward(self, hands84, pose44):
        x = torch.cat([hands84, pose44], dim=-1)  # (B, T, 128)
        dx = torch.zeros_like(x)
        dx[:, 1:, :] = x[:, 1:, :] - x[:, :-1, :]
        feat = torch.cat([x, dx], dim=-1)  # (B, T, 256)

        h = self.input_proj(feat)
        seq_out, _ = self.gru(h)

        scores = self.attn_weights(seq_out)
        weights = torch.softmax(scores, dim=1)
        pooled = (seq_out * weights).sum(dim=1)

        return self.classifier(pooled)


class LandmarkSequenceDataset(Dataset):
    def __init__(self, hands84, pose44, labels, augment=False):
        self.hands84 = hands84.astype(np.float32)
        self.pose44 = pose44.astype(np.float32)
        self.labels = labels.astype(np.int64)
        self.augment = augment

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        h = self.hands84[idx].copy()
        p = self.pose44[idx].copy()

        if self.augment:
            scale = np.random.uniform(0.92, 1.08)
            shift_x = np.random.uniform(-0.04, 0.04)
            shift_y = np.random.uniform(-0.04, 0.04)

            for arr in (h, p):
                mask = np.abs(arr) > 1e-6
                xs = arr[:, 0::2]
                ys = arr[:, 1::2]
                m_x = mask[:, 0::2]
                m_y = mask[:, 1::2]
                xs[m_x] = xs[m_x] * scale + shift_x
                ys[m_y] = ys[m_y] * scale + shift_y
                arr += np.random.normal(0, 0.008, size=arr.shape).astype(np.float32) * mask

            # Random frame-level hand dropout to improve robustness to occlusion
            if np.random.rand() < 0.2:
                drop_mask = np.random.rand(h.shape[0], 1) < 0.15
                h = np.where(drop_mask, 0.0, h)

        return torch.from_numpy(h), torch.from_numpy(p), torch.tensor(self.labels[idx], dtype=torch.long)


def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss = 0.0
    correct = 0
    top5_correct = 0
    total = 0
    with torch.no_grad():
        for h, p, y in loader:
            h, p, y = h.to(device), p.to(device), y.to(device)
            logits = model(h, p)
            loss = criterion(logits, y)
            total_loss += loss.item() * y.size(0)
            preds = logits.argmax(dim=-1)
            correct += (preds == y).sum().item()
            top5 = logits.topk(5, dim=-1).indices
            top5_correct += (top5 == y.unsqueeze(1)).any(dim=1).sum().item()
            total += y.size(0)
    return total_loss / total, correct / total, top5_correct / total


def main():
    set_seed()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data = np.load(DATA_PATH)
    hands84 = data["hands84"]
    pose44 = data["pose44"]
    labels = data["labels"]
    class_names = [str(c) for c in data["class_names"]]
    num_classes = len(class_names)

    print(f"Loaded {len(labels)} sequences, {num_classes} classes, seq_len={hands84.shape[1]}. Device: {device}", flush=True)

    splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
    train_idx, val_idx = next(splitter.split(hands84, labels))

    train_ds = LandmarkSequenceDataset(hands84[train_idx], pose44[train_idx], labels[train_idx], augment=True)
    val_ds = LandmarkSequenceDataset(hands84[val_idx], pose44[val_idx], labels[val_idx], augment=False)

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False)

    model = ISLSequenceModel(num_classes=num_classes).to(device)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
    optimizer = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)

    best_val_acc = 0.0
    best_top5 = 0.0
    t0 = time.time()

    for epoch in range(1, EPOCHS + 1):
        model.train()
        train_loss = 0.0
        train_correct = 0
        train_total = 0

        for h, p, y in train_loader:
            h, p, y = h.to(device), p.to(device), y.to(device)
            optimizer.zero_grad()
            logits = model(h, p)
            loss = criterion(logits, y)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()

            train_loss += loss.item() * y.size(0)
            train_correct += (logits.argmax(dim=-1) == y).sum().item()
            train_total += y.size(0)

        scheduler.step()
        val_loss, val_acc, val_top5 = evaluate(model, val_loader, criterion, device)

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_top5 = val_top5
            torch.save(
                {
                    "model_type": "ISLSequenceModel_v2",
                    "state_dict": model.state_dict(),
                    "num_classes": num_classes,
                    "class_names": class_names,
                    "seq_len": int(hands84.shape[1]),
                    "val_acc": float(val_acc),
                    "val_top5": float(val_top5),
                },
                MODEL_OUT,
            )

        if epoch % 15 == 0 or epoch == 1 or epoch == EPOCHS:
            print(
                f"Epoch {epoch:3d}/{EPOCHS} | "
                f"train_loss={train_loss/train_total:.4f} train_acc={train_correct/train_total*100:.1f}% | "
                f"val_loss={val_loss:.4f} val_acc={val_acc*100:.1f}% top5={val_top5*100:.1f}%",
                flush=True,
            )

    print(f"\nTraining complete in {time.time() - t0:.1f}s", flush=True)
    print(f"Best Val Top-1 Accuracy: {best_val_acc*100:.2f}% | Top-5 Accuracy: {best_top5*100:.2f}%", flush=True)
    print(f"Saved checkpoint to {MODEL_OUT}", flush=True)


if __name__ == "__main__":
    main()

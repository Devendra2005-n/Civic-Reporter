import os
import copy
import json
import random
import shutil
import time
import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import datasets, models, transforms
from torch.utils.data import DataLoader, Subset

DATA_DIR = 'ml_service/dataset/train'
MODEL_SAVE_PATH = 'ml_service/civic_model.pth'
CLASSES_SAVE_PATH = 'ml_service/classes.json'
ONNX_SAVE_PATH = 'ml_service/civic_model.onnx'
BACKEND_ML_DIR = 'backend/ml'

BATCH_SIZE = 32
NUM_EPOCHS = 10
MAX_PER_CLASS = 500
MAX_CLEAN_ROAD = 1500
MAX_DRAINAGE = 1000
SEED = 42

def train_and_export():
    start_time = time.time()
    print("=" * 60)
    print("Training Civic Model with Clean Road & UI Screenshot Detection...")
    print("=" * 60)

    # 1. Transforms (full-frame resize preserves UI layout/edges on wide screenshots)
    train_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(p=0.3),
        transforms.ColorJitter(brightness=0.15, contrast=0.15),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    val_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    # 2. Load dataset
    full_dataset = datasets.ImageFolder(DATA_DIR, transform=train_transform)
    class_names = full_dataset.classes
    num_classes = len(class_names)
    print(f"Discovered {num_classes} classes: {class_names}")

    # Build stratified balanced subset indices (80/20 train/val per class)
    random.seed(SEED)
    torch.manual_seed(SEED)
    targets = full_dataset.targets
    class_to_indices = {i: [] for i in range(num_classes)}
    for idx, target in enumerate(targets):
        class_to_indices[target].append(idx)

    train_indices = []
    val_indices = []
    clean_road_idx = class_names.index('clean_road') if 'clean_road' in class_names else -1
    drainage_idx = class_names.index('drainage') if 'drainage' in class_names else -1

    print("\nSamples per class (stratified subset):")
    for i, name in enumerate(class_names):
        indices = list(class_to_indices[i])
        if name == 'drainage':
            # Group by sub-source + base scene so Roboflow augmented copies never leak across train/val
            sub_groups = {'water_leakage': {}, 'manhole': {}, 'other': {}}
            for idx in indices:
                bname = os.path.basename(full_dataset.samples[idx][0])
                base_key = bname.split('.rf.')[0]
                if bname.startswith('water_leakage_'):
                    sub_groups['water_leakage'].setdefault(base_key, []).append(idx)
                elif bname.startswith('manhole_'):
                    sub_groups['manhole'].setdefault(base_key, []).append(idx)
                else:
                    sub_groups['other'].setdefault(base_key, []).append(idx)

            cls_train, cls_val = [], []
            for sub_name, groups_dict in sub_groups.items():
                if not groups_dict:
                    continue
                keys = list(groups_dict.keys())
                random.shuffle(keys)
                n_val_groups = max(1, int(0.2 * len(keys)))
                for k in keys[:n_val_groups]:
                    cls_val.extend(groups_dict[k])
                for k in keys[n_val_groups:]:
                    cls_train.extend(groups_dict[k])

            # Respect MAX_DRAINAGE cap proportionally if needed
            if len(cls_train) + len(cls_val) > MAX_DRAINAGE:
                ratio = MAX_DRAINAGE / (len(cls_train) + len(cls_val))
                cls_val = random.sample(cls_val, max(1, int(len(cls_val) * ratio)))
                cls_train = random.sample(cls_train, MAX_DRAINAGE - len(cls_val))

            val_indices.extend(cls_val)
            train_indices.extend(cls_train)
            print(f"  - {name}: {len(cls_train) + len(cls_val)} / {len(indices)} images (train={len(cls_train)}, val={len(cls_val)})")
            continue

        cap = MAX_CLEAN_ROAD if name == 'clean_road' else MAX_PER_CLASS
        sampled = random.sample(indices, min(len(indices), cap))
        random.shuffle(sampled)
        val_count = max(1, int(0.2 * len(sampled)))
        val_indices.extend(sampled[:val_count])
        train_indices.extend(sampled[val_count:])
        print(f"  - {name}: {len(sampled)} / {len(indices)} images (train={len(sampled) - val_count}, val={val_count})")

    random.shuffle(train_indices)
    random.shuffle(val_indices)
    print(f"\nTotal dataset size: {len(train_indices) + len(val_indices)} images (train={len(train_indices)}, val={len(val_indices)})")

    train_subset = Subset(datasets.ImageFolder(DATA_DIR, transform=train_transform), train_indices)
    val_subset = Subset(datasets.ImageFolder(DATA_DIR, transform=val_transform), val_indices)

    dataloaders = {
        'train': DataLoader(train_subset, batch_size=BATCH_SIZE, shuffle=True, num_workers=0),
        'val': DataLoader(val_subset, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
    }
    dataset_sizes = {'train': len(train_subset), 'val': len(val_subset)}

    device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
    print(f"Training on device: {device}")

    # 3. Model Architecture: Pre-trained ResNet18 (resume/expand from existing checkpoint if available)
    model = models.resnet18(weights=models.ResNet18_Weights.DEFAULT)
    num_ftrs = model.fc.in_features
    model.fc = nn.Linear(num_ftrs, num_classes)

    resumed = False
    expanded_head = False
    if os.path.exists(MODEL_SAVE_PATH):
        try:
            state_dict = torch.load(MODEL_SAVE_PATH, map_location=device)
            if state_dict.get('fc.weight') is not None and state_dict['fc.weight'].shape[0] == num_classes:
                model.load_state_dict(state_dict)
                resumed = True
                print(f"Resumed existing weights from: {MODEL_SAVE_PATH}")
            elif os.path.exists(CLASSES_SAVE_PATH):
                with open(CLASSES_SAVE_PATH, 'r') as f:
                    old_classes = json.load(f)
                new_state = model.state_dict()
                for k, v in state_dict.items():
                    if k not in ('fc.weight', 'fc.bias') and k in new_state and new_state[k].shape == v.shape:
                        new_state[k] = v
                if 'fc.weight' in state_dict and 'fc.bias' in state_dict:
                    for old_idx, cls_name in enumerate(old_classes):
                        if cls_name in class_names and old_idx < state_dict['fc.weight'].shape[0]:
                            new_idx = class_names.index(cls_name)
                            new_state['fc.weight'][new_idx] = state_dict['fc.weight'][old_idx]
                            new_state['fc.bias'][new_idx] = state_dict['fc.bias'][old_idx]
                model.load_state_dict(new_state)
                resumed = True
                expanded_head = True
                print(f"Transferred backbone + {len(old_classes)} class heads from {MODEL_SAVE_PATH} into {num_classes} classes")
        except Exception as load_err:
            print(f"Could not resume checkpoint ({load_err}); starting from ImageNet weights.")

    model = model.to(device)

    criterion = nn.CrossEntropyLoss()
    if expanded_head:
        backbone_params = [p for n, p in model.named_parameters() if not n.startswith('fc.')]
        optimizer = optim.SGD(
            [
                {'params': backbone_params, 'lr': 0.001},
                {'params': model.fc.parameters(), 'lr': 0.004},
            ],
            momentum=0.9,
            weight_decay=1e-4,
        )
    else:
        base_lr = 0.001 if resumed else 0.003
        optimizer = optim.SGD(model.parameters(), lr=base_lr, momentum=0.9, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=NUM_EPOCHS, eta_min=1e-5)

    # 4. Training Loop
    best_score = -1.0
    best_acc = 0.0
    best_clean_acc = 0.0
    best_drainage_acc = 0.0
    best_model_wts = copy.deepcopy(model.state_dict())
    for epoch in range(NUM_EPOCHS):
        epoch_start = time.time()
        print(f"\nEpoch {epoch + 1}/{NUM_EPOCHS}", flush=True)
        print("-" * 25, flush=True)

        for phase in ['train', 'val']:
            if phase == 'train':
                model.train()
            else:
                model.eval()

            running_loss = 0.0
            running_corrects = 0
            clean_corrects = 0
            clean_total = 0
            drain_corrects = 0
            drain_total = 0

            for inputs, labels in dataloaders[phase]:
                inputs = inputs.to(device)
                labels = labels.to(device)

                optimizer.zero_grad()

                with torch.set_grad_enabled(phase == 'train'):
                    outputs = model(inputs)
                    _, preds = torch.max(outputs, 1)
                    loss = criterion(outputs, labels)

                    if phase == 'train':
                        loss.backward()
                        optimizer.step()

                running_loss += loss.item() * inputs.size(0)
                running_corrects += torch.sum(preds == labels.data)

                if clean_road_idx >= 0:
                    clean_mask = (labels.data == clean_road_idx)
                    if clean_mask.any():
                        clean_total += int(clean_mask.sum().item())
                        clean_corrects += int((preds[clean_mask] == labels.data[clean_mask]).sum().item())

                if drainage_idx >= 0:
                    drain_mask = (labels.data == drainage_idx)
                    if drain_mask.any():
                        drain_total += int(drain_mask.sum().item())
                        drain_corrects += int((preds[drain_mask] == labels.data[drain_mask]).sum().item())

            if phase == 'train':
                scheduler.step()

            epoch_loss = running_loss / dataset_sizes[phase]
            epoch_acc = (running_corrects.double() / dataset_sizes[phase]).item()
            clean_acc = (clean_corrects / clean_total) if clean_total > 0 else 0.0
            drain_acc = (drain_corrects / drain_total) if drain_total > 0 else 0.0
            print(
                f"{phase.upper()} Loss: {epoch_loss:.4f} | Acc: {epoch_acc:.4f} "
                f"| clean_road: {clean_acc:.4f} ({clean_corrects}/{clean_total}) "
                f"| drainage: {drain_acc:.4f} ({drain_corrects}/{drain_total})",
                flush=True,
            )

            if phase == 'val':
                composite_score = 0.4 * epoch_acc + 0.3 * clean_acc + 0.3 * drain_acc
                if composite_score > best_score or (abs(composite_score - best_score) < 1e-6 and epoch_acc > best_acc):
                    best_score = composite_score
                    best_acc = epoch_acc
                    best_clean_acc = clean_acc
                    best_drainage_acc = drain_acc
                    best_model_wts = copy.deepcopy(model.state_dict())

        print(f"Epoch time: {time.time() - epoch_start:.1f}s", flush=True)

    model.load_state_dict(best_model_wts)

    # Per-class validation accuracy summary using best weights
    model.eval()
    cls_correct = [0] * num_classes
    cls_total = [0] * num_classes
    with torch.no_grad():
        for inputs, labels in dataloaders['val']:
            inputs = inputs.to(device)
            preds = model(inputs).argmax(1).cpu().tolist()
            for p, y in zip(preds, labels.tolist()):
                cls_total[y] += 1
                if p == y:
                    cls_correct[y] += 1

    print(f"\nBest Val Acc: {best_acc:.4f} | Best clean_road: {best_clean_acc:.4f} | Best drainage: {best_drainage_acc:.4f}")
    print("Per-class validation accuracy:")
    for i, name in enumerate(class_names):
        acc_i = (cls_correct[i] / cls_total[i]) if cls_total[i] > 0 else 0.0
        print(f"  - {name:20s}: {cls_correct[i]:3d}/{cls_total[i]:3d} ({acc_i:.4f})")

    # 5. Save PyTorch model and classes
    torch.save(model.state_dict(), MODEL_SAVE_PATH)
    print(f"\n[OK] PyTorch weights saved to: {MODEL_SAVE_PATH} (Best Val Acc: {best_acc:.4f})")

    with open(CLASSES_SAVE_PATH, 'w') as f:
        json.dump(class_names, f, indent=2)
    print(f"[OK] Class labels saved to: {CLASSES_SAVE_PATH}: {class_names}")

    # 6. Export to ONNX
    print("\nExporting to ONNX format...")
    model.eval()
    dummy_input = torch.randn(1, 3, 224, 224, device=device)
    torch.onnx.export(
        model,
        dummy_input,
        ONNX_SAVE_PATH,
        dynamo=False,
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={
            "input": {0: "batch_size"},
            "output": {0: "batch_size"},
        },
    )
    onnx_size_mb = os.path.getsize(ONNX_SAVE_PATH) / (1024 * 1024)
    print(f"[OK] Exported ONNX model ({onnx_size_mb:.1f} MB) to: {ONNX_SAVE_PATH}")

    # 7. Sync to backend/ml
    os.makedirs(BACKEND_ML_DIR, exist_ok=True)
    shutil.copy(ONNX_SAVE_PATH, os.path.join(BACKEND_ML_DIR, 'civic_model.onnx'))
    shutil.copy(CLASSES_SAVE_PATH, os.path.join(BACKEND_ML_DIR, 'classes.json'))
    print(f"[OK] Synchronized model & classes to: {BACKEND_ML_DIR}")
    print(f"Total training time: {time.time() - start_time:.1f}s")

if __name__ == '__main__':
    train_and_export()

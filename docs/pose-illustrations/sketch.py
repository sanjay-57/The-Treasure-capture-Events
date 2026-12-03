"""Coloured pencil sketch of a photo with every face blurred.

    python sketch.py <yunet.onnx> <out_dir> <photo.jpg>... [--style a|b] [--boxes]

Faces are found with OpenCV's YuNet detector, softened with a feathered
elliptical blur, then the whole photo is drawn as a coloured pencil sketch
(graphite lines from a colour-dodge blend, light hatching, washed colour,
paper grain). Output: <out_dir>/<name>.jpg at 600x800.
"""
import os
import sys

import cv2
import numpy as np

W, H = 600, 800


def fit(img):
    h, w = img.shape[:2]
    s = max(W / w, H / h)
    img = cv2.resize(img, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    h, w = img.shape[:2]
    x, y = (w - W) // 2, (h - H) // 2
    return img[y:y + H, x:x + W]


def faces(det, img):
    found = []
    for scale in (1.0, 1.6):
        im = img if scale == 1.0 else cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        det.setInputSize((im.shape[1], im.shape[0]))
        _, f = det.detect(im)
        if f is None:
            continue
        for row in f:
            x, y, w, h = (row[:4] / scale).tolist()
            found.append((x, y, w, h, float(row[-1])))
    # drop duplicates from the two scales
    keep = []
    for f in sorted(found, key=lambda f: -f[4]):
        cx, cy = f[0] + f[2] / 2, f[1] + f[3] / 2
        if all(abs(cx - (k[0] + k[2] / 2)) > k[2] / 2 or abs(cy - (k[1] + k[3] / 2)) > k[3] / 2 for k in keep):
            keep.append(f)
    return keep


def blur_faces(img, boxes):
    out = img.copy()
    for x, y, w, h, _ in boxes:
        cx, cy = x + w / 2, y + h * 0.45
        ax, ay = w * 0.75, h * 0.85
        mask = np.zeros(img.shape[:2], np.float32)
        cv2.ellipse(mask, (int(cx), int(cy)), (int(ax), int(ay)), 0, 0, 360, 1.0, -1)
        feather = max(3, int(w * 0.25)) | 1
        mask = cv2.GaussianBlur(mask, (0, 0), feather / 2)[..., None]
        k = max(9, int(w * 0.45)) | 1
        soft = cv2.GaussianBlur(img, (k, k), 0)
        soft = cv2.GaussianBlur(soft, (k, k), 0)
        out = (out * (1 - mask) + soft * mask).astype(np.uint8)
    return out


rng = np.random.default_rng(7)


def hatch(shape, angle, length=15):
    noise = rng.random(shape, dtype=np.float32)
    k = np.zeros((length, length), np.float32)
    k[length // 2, :] = 1
    rot = cv2.getRotationMatrix2D((length / 2 - 0.5, length / 2 - 0.5), angle, 1)
    k = cv2.warpAffine(k, rot, (length, length))
    k /= k.sum()
    t = cv2.filter2D(noise, -1, k)
    return (t - t.min()) / (t.max() - t.min())


PAPER = None


def paper():
    global PAPER
    if PAPER is None:
        n = rng.random((H, W), dtype=np.float32)
        n = cv2.GaussianBlur(n, (0, 0), 0.8)
        n = (n - n.min()) / (n.max() - n.min())
        PAPER = 0.94 + 0.06 * n
    return PAPER


def sketch(img):
    smooth = cv2.bilateralFilter(img, 9, 50, 7)
    smooth = cv2.bilateralFilter(smooth, 9, 50, 7)
    gray = cv2.cvtColor(smooth, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255

    # Graphite outlines: extended difference-of-Gaussians (XDoG).
    g1 = cv2.GaussianBlur(gray, (0, 0), 1.1)
    g2 = cv2.GaussianBlur(gray, (0, 0), 1.1 * 1.6)
    d = g1 - 0.985 * g2
    lines = np.where(d >= 0.004, 1.0, 1 + np.tanh(55 * (d - 0.004)))
    lines = np.clip(lines, 0, 1)
    lines = cv2.GaussianBlur(lines.astype(np.float32), (0, 0), 0.5)

    # Soft pencil shading from a colour-dodge blend.
    inv_blur = cv2.GaussianBlur(1 - gray, (0, 0), 8)
    dodge = np.clip(gray / np.maximum(0.02, 1 - inv_blur), 0, 1) ** 1.6

    # Hatching in the darker tones, two directions.
    tone = cv2.GaussianBlur(gray, (0, 0), 3)
    h1, h2 = hatch(gray.shape, 35, 21), hatch(gray.shape, -45, 21)
    mid = np.clip((0.7 - tone) / 0.7, 0, 1)
    dark = np.clip((0.4 - tone) / 0.4, 0, 1)
    shade = 1 - 0.45 * mid * (h1 > 0.6) - 0.5 * dark * (h2 > 0.6)

    # Colour laid on in strokes over white paper, lighter than the photo.
    hsv = cv2.cvtColor(smooth, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.1, 0, 255)
    color = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) / 255
    strokes = hatch(gray.shape, 60, 17)
    amount = (0.45 + 0.4 * (strokes > 0.5)) * (0.55 + 0.45 * (1 - tone))
    paper_col = np.array([0.95, 0.97, 0.99], np.float32)  # BGR, warm white
    base = paper_col * (1 - amount[..., None]) + color * amount[..., None]

    out = base * (lines * shade * (0.55 + 0.45 * dodge) * paper())[..., None]
    return (out * 255).clip(0, 255).astype(np.uint8)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    model, out_dir, photos = args[0], args[1], args[2:]
    draw_boxes = '--boxes' in sys.argv
    det = cv2.FaceDetectorYN.create(model, '', (320, 320), 0.6, 0.3, 5000)
    # Hand-placed boxes (600x800 coords) for faces the detector misses:
    # {"pose-id": [[x, y, w, h], ...]} in faces-extra.json beside this script.
    extra_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces-extra.json')
    extra = {}
    if os.path.exists(extra_path):
        import json
        extra = json.load(open(extra_path))
    os.makedirs(out_dir, exist_ok=True)
    for p in photos:
        name = os.path.splitext(os.path.basename(p))[0]
        img = fit(cv2.imread(p))
        fix = extra.get(name, [])
        if isinstance(fix, dict):  # {"replace": [...]}: skip detection, use only these
            boxes = [(*b, 1.0) for b in fix['replace']]
        else:
            boxes = faces(det, img) + [(*b, 1.0) for b in fix]
        out = sketch(blur_faces(img, boxes))
        if draw_boxes:
            for x, y, w, h, s in boxes:
                cv2.rectangle(out, (int(x), int(y)), (int(x + w), int(y + h)), (0, 0, 255), 2)
        cv2.imwrite(os.path.join(out_dir, name + '.jpg'), out, [cv2.IMWRITE_JPEG_QUALITY, 82])
        print(name, len(boxes), 'faces')


main()

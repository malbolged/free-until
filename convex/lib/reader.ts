/** Prints plain facts about the file. It gives no opinion. */
export const READER = `
import json, sys
facts = {"opened": False}

def flat(cv2, np):
    image = cv2.imread("returned", cv2.IMREAD_UNCHANGED)
    if image is not None and image.ndim == 3 and image.shape[2] == 4:
        alpha = image[:, :, 3:] / 255.0
        image = (image[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)
    if image is not None and image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    return image

def decode(cv2, image):
    for width in (image.shape[1], 600, 1000):
        scale = width / image.shape[1]
        sized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST if scale > 1 else cv2.INTER_AREA)
        framed = cv2.copyMakeBorder(sized, 50, 50, 50, 50, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        text = cv2.QRCodeDetector().detectAndDecode(framed)[0]
        if text:
            return text
    # A second reader, closer to what phones use, copes with codes that have a logo on them.
    import zxingcpp
    found = zxingcpp.read_barcodes(framed)
    return found[0].text if found else ""

def mixed_squares(cv2, np, image):
    """Every square of a clean code is one colour. Counts those that are not."""
    grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    dark = grey < 128
    rows, cols = np.where(dark.any(1))[0], np.where(dark.any(0))[0]
    box = grey[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
    ring = np.array([[max(abs(r - 3), abs(c - 3)) != 2 for c in range(7)] for r in range(7)])
    for side in range(21, 78, 4):
        size = box.shape[1] / side
        if size < 3 or abs(box.shape[0] - box.shape[1]) > size:
            continue
        middle = ((np.arange(side) + 0.5) * size).astype(int).clip(0, min(box.shape) - 1)
        squares = box[np.ix_(middle, middle)] < 128
        # The three big corner squares only line up when we guessed the size of the code right.
        corners = [squares[:7, :7], squares[:7, -7:], squares[-7:, :7]]
        if sum(int((corner == ring).sum()) for corner in corners) < 145:
            continue
        spans = [(int((n + 0.3) * size), int((n + 0.7) * size) + 1) for n in range(side)]
        cells = [box[a:b, c:d] for a, b in spans for c, d in spans]
        return sum(int(cell.max()) - int(cell.min()) > 90 for cell in cells)
    return None

def cutout(cv2, np):
    image = cv2.imread("returned", cv2.IMREAD_UNCHANGED)
    if image is None:
        return
    if image.dtype == np.uint16:
        image = (image // 257).astype(np.uint8)
    height, width = image.shape[:2]
    facts.update(opened=True, width=width, height=height, cleared=None)
    sent, subject = cv2.imread("sent.png"), cv2.imread("subject.png", cv2.IMREAD_GRAYSCALE)
    tall, wide = subject.shape
    # A picture cropped to its subject no longer lines up with ours, so we don't compare it.
    if abs(width / height - wide / tall) > 0.02:
        return
    image = cv2.resize(image, (wide, tall), interpolation=cv2.INTER_AREA)
    clear = image[:, :, 3] if image.ndim == 3 and image.shape[2] == 4 else np.full((tall, wide), 255, np.uint8)
    # Edges are a matter of taste, so only look well inside and well outside the subject.
    near = np.ones((25, 25), np.uint8)
    inside = cv2.erode(subject, near) > 250
    outside = cv2.dilate(subject, near) < 5
    colour = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR) if image.ndim == 2 else image[:, :, :3]
    solid = inside & (clear > 200)
    other = np.abs(colour.astype(int) - sent.astype(int)).max(2) > 60
    facts.update(
        cleared=float((clear[outside] < 30).mean()),
        kept=float((clear[inside] > 200).mean()),
        painted=float((other & solid).sum() / max(1, solid.sum())),
    )

def photo(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    height, width = image.shape[:2]
    facts.update(opened=True, width=width, height=height, painted=None)
    sent = cv2.imread("sent.png")
    tall, wide = sent.shape[:2]
    if abs(width / height - wide / tall) > 0.02:
        return
    # Compare at one size, a little blurred, so that only things that were added stand out.
    small = lambda one: cv2.GaussianBlur(cv2.resize(one, (400, 300), interpolation=cv2.INTER_AREA), (5, 5), 0).astype(int)
    facts["painted"] = float((np.abs(small(image) - small(sent)).max(2) > 30).mean())

def compare_page(cv2, np, image):
    """Holds a page next to ours. Fonts differ a little, so our print only has to be near its place."""
    import pypdfium2
    ours = pypdfium2.PdfDocument("sent.pdf")[0].render(scale=2).to_numpy()[:, :, :3]
    tall, wide = ours.shape[:2]
    height, width = image.shape[:2]
    if abs(width / height - wide / tall) > 0.02:
        return None, None
    grey = cv2.cvtColor(cv2.resize(image, (wide, tall), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    near = np.ones((25, 25), np.uint8)
    print_here = cv2.cvtColor(ours, cv2.COLOR_BGR2GRAY) < 160
    lines = cv2.dilate(print_here.astype(np.uint8), near) > 0
    found = cv2.dilate((grey < 160).astype(np.uint8), near) > 0
    return float(found[print_here].mean()), float((grey[~lines] < 235).mean())

def page(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    kept, ink = compare_page(cv2, np, image)
    facts.update(opened=True, width=image.shape[1], height=image.shape[0], print=kept, ink=ink)

def signed(cv2, np):
    import pypdfium2
    from pypdf import PdfReader
    pages = PdfReader("returned").pages
    drawn = pypdfium2.PdfDocument("returned")[0].render(scale=2, may_draw_forms=True).to_numpy()[:, :, :3]
    kept, ink = compare_page(cv2, np, drawn)
    text = " ".join((p.extract_text() or "") for p in pages)[:5000]
    facts.update(opened=True, pages=len(pages), text=text, print=kept, ink=ink)

def logo(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    height, width = image.shape[:2]
    from rapidocr_onnxruntime import RapidOCR
    read = RapidOCR()
    seen = []
    # Big round letters are read best when small, and a small maker's name when large. The reader
    # finds nothing at all when a logo fills the whole picture, so it gets a wide white edge.
    for size in (300, 900):
        scale = size / max(height, width)
        sized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        framed = cv2.copyMakeBorder(sized, 150, 150, 150, 150, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        seen += [line[1] for line in read(framed)[0] or [] if float(line[2]) > 0.7]
    facts.update(opened=True, width=width, height=height, seen=seen)

def transcript():
    import re
    raw = open("returned", "rb").read()
    text = raw.decode("utf-16" if raw[:2] in (bytes([255, 254]), bytes([254, 255])) else "utf-8-sig")
    # Subtitle files carry line numbers and times that nobody said.
    text = re.sub(r"^WEBVTT.*$|^\\d+$|[\\[(]?\\d+:\\d\\d(:\\d\\d)?([.,]\\d+)?[\\])]?|-->", " ", text, flags=re.M)
    facts.update(opened=True, text=text[:5000])

def word():
    import re, zipfile
    from xml.etree import ElementTree
    parts = zipfile.ZipFile("returned")
    names = [name for name in parts.namelist() if re.fullmatch(r"word/(document|header\\d*|footer\\d*)\\.xml", name)]
    found = []
    for name in names:
        for piece in ElementTree.fromstring(parts.read(name)).iter():
            tag = piece.tag.split("}")[-1]
            # A word can be spread over several pieces. A new paragraph, tab or line ends it.
            found.append((piece.text or "") if tag == "t" else " " if tag in ("p", "tab", "br", "cr") else "")
    facts.update(opened="word/document.xml" in names, text="".join(found)[:5000])

def sound(np):
    import miniaudio
    heard = miniaudio.decode_file("returned", output_format=miniaudio.SampleFormat.SIGNED16, nchannels=1, sample_rate=16000)
    wave = np.array(heard.samples, dtype=float) / 32768
    notes = []
    for third in np.array_split(wave, 3):
        middle = third[len(third) // 5 : -(len(third) // 5) or None]
        strength = np.abs(np.fft.rfft(middle * np.hanning(len(middle))))
        notes.append(float(strength.argmax() * 16000 / len(middle)))
    facts.update(opened=True, seconds=len(wave) / 16000, notes=notes, loud=float(np.abs(wave).max()))

def unpack():
    """Some tools put even a single file in a zip. A Word file is a zip too, and stays as it is."""
    import zipfile
    if sys.argv[1] == "word" or not zipfile.is_zipfile("returned"):
        return
    with zipfile.ZipFile("returned") as parts:
        files = [part for part in parts.infolist() if not part.is_dir()]
        if len(files) == 1 and files[0].file_size < 50_000_000:
            content = parts.read(files[0])
            open("returned", "wb").write(content)

try:
    unpack()
    if sys.argv[1] == "sound":
        import numpy as np
        sound(np)
    elif sys.argv[1] == "photo":
        import cv2, numpy as np
        photo(cv2, np)
    elif sys.argv[1] == "word":
        word()
    elif sys.argv[1] == "transcript":
        transcript()
    elif sys.argv[1] in ("page", "signed", "logo"):
        import cv2, numpy as np
        {"page": page, "signed": signed, "logo": logo}[sys.argv[1]](cv2, np)
    elif sys.argv[1] == "cutout":
        import cv2, numpy as np
        cutout(cv2, np)
    elif sys.argv[1] == "qr":
        import cv2, numpy as np
        image = flat(cv2, np)
        if image is not None:
            facts["opened"] = True
            facts["mixed"] = mixed_squares(cv2, np, image)
            facts["code"] = decode(cv2, image)
    else:
        from pypdf import PdfReader
        pages = PdfReader("returned").pages
        facts.update(opened=True, pages=len(pages), text=" ".join((p.extract_text() or "") for p in pages)[:5000])
except Exception as error:
    facts["error"] = type(error).__name__
print("FACTS " + json.dumps(facts))
`;

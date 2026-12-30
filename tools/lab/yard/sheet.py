# Puts pictures side by side: sheet.py out.png columns width file...
import sys
from PIL import Image
out, cols, width, *files = sys.argv[1:]
cols, width = int(cols), int(width)
ims = [Image.open(f).convert('RGB') for f in files]
ims = [i.resize((width, round(i.height * width / i.width)), Image.LANCZOS) for i in ims]
rows = [ims[i:i + cols] for i in range(0, len(ims), cols)]
gap = 8
H = sum(max(i.height for i in r) for r in rows) + gap * (len(rows) - 1)
sheet = Image.new('RGB', (cols * width + gap * (cols - 1), H), (128, 128, 128))
y = 0
for r in rows:
    x = 0
    for i in r:
        sheet.paste(i, (x, y)); x += width + gap
    y += max(i.height for i in r) + gap
sheet.save(out)

# Two raw screencaps (a 16-byte header: width, height, format, colour space; then RGBA): how many
# cells of the stress grid (6 columns, 56 dp capsules, 8 dp gap; stres/StresFixture.tsx) differ.
import struct
import sys

def read(path):
    data = open(path, 'rb').read()
    w, h = struct.unpack('<II', data[:8])
    return w, h, data[16:]

w, h, a = read(sys.argv[1])
_, _, b = read(sys.argv[2])
count = int(sys.argv[3]) if len(sys.argv) > 3 else 48
density = w / 411.43  # a 1080 px wide screen at 2.625
step = w / 6
size = 56 * density
row = (56 + 8) * density
moved = 0
cells = 0
for r in range(8):
    for c in range(6):
        x0 = int(c * step + (step - size) / 2)
        y0 = int(r * row + 8 * density)
        if y0 + size > h or r * 6 + c >= count:
            continue
        cells += 1
        diff = 0
        for y in range(y0, int(y0 + size), 3):
            for x in range(x0, int(x0 + size), 3):
                i = (y * w + x) * 4
                if a[i:i + 3] != b[i:i + 3]:
                    diff += 1
        if diff > 0:
            moved += 1
print(f'{moved}/{cells} hucre degisti')

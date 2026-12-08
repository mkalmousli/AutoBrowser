#!/usr/bin/env python3
"""Renders icons/*.png from the same shapes as logo.svg. Standard library only."""
import struct
import zlib
from pathlib import Path

CURSOR = [(36, 28), (36, 94), (53, 78), (65, 103), (80, 96), (68, 72), (91, 71)]
SPARK = [(91, 22), (95, 35), (108, 39), (95, 43), (91, 56), (87, 43), (74, 39), (87, 35)]
ON = ((155, 123, 255), (61, 123, 255), (111, 242, 196))
OFF = ((122, 128, 142), (82, 88, 102), (180, 185, 196))
SAMPLES = 4


def inside(polygon, x, y):
    hit = False
    for (x1, y1), (x2, y2) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


def in_tile(x, y, low=4, high=124, radius=30):
    if not (low <= x <= high and low <= y <= high):
        return False
    cx = min(max(x, low + radius), high - radius)
    cy = min(max(y, low + radius), high - radius)
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2


def color(x, y, palette):
    start, end, accent = palette
    if not in_tile(x, y):
        return None
    if inside(CURSOR, x, y):
        return (255, 255, 255)
    if inside(SPARK, x, y):
        return accent
    t = min(max((x + y - 8) / 240, 0), 1)
    return tuple(a + (b - a) * t for a, b in zip(start, end))


def pixel(column, row, size, palette):
    scale = 128 / size
    hits = []
    for i in range(SAMPLES):
        for j in range(SAMPLES):
            x = (column + (i + 0.5) / SAMPLES) * scale
            y = (row + (j + 0.5) / SAMPLES) * scale
            value = color(x, y, palette)
            if value:
                hits.append(value)
    if not hits:
        return bytes(4)
    rgb = [round(sum(channel) / len(hits)) for channel in zip(*hits)]
    return bytes(rgb + [round(255 * len(hits) / SAMPLES ** 2)])


def chunk(kind, data):
    body = kind + data
    return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))


def png(size, palette):
    rows = b"".join(
        b"\0" + b"".join(pixel(c, r, size, palette) for c in range(size)) for r in range(size)
    )
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    parts = chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")
    return b"\x89PNG\r\n\x1a\n" + parts


if __name__ == "__main__":
    target = Path(__file__).resolve().parent.parent / "icons"
    for size in (16, 32, 48, 128):
        (target / f"on-{size}.png").write_bytes(png(size, ON))
        (target / f"off-{size}.png").write_bytes(png(size, OFF))

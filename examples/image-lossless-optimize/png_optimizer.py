"""Recompress PNG image data while preserving the filtered scanlines and other chunks."""

import struct
import zlib


SIGNATURE = b"\x89PNG\r\n\x1a\n"
MAX_SCANLINE_BYTES = 128 * 1024 * 1024
CHANNELS = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}
DEPTHS = {0: (1, 2, 4, 8, 16), 2: (8, 16), 3: (1, 2, 4, 8), 4: (8, 16), 6: (8, 16)}
ADAM7 = ((0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4), (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2))
RENDER_CHUNKS = {
    b"bKGD", b"cHRM", b"cICP", b"cLLI", b"gAMA", b"hIST", b"iCCP",
    b"mDCV", b"sBIT", b"sPLT", b"sRGB", b"tRNS",
}


def scanline_layout(width, height, depth, color, interlace):
    passes = ADAM7 if interlace else ((0, 0, 1, 1),)
    layout = []
    for left, top, dx, dy in passes:
        columns = (width - left + dx - 1) // dx
        rows = (height - top + dy - 1) // dy
        if columns > 0 and rows > 0:
            stride = 1 + (columns * CHANNELS[color] * depth + 7) // 8
            layout.append((stride, rows))
    return layout


def parse_header(chunk):
    if len(chunk) != 13:
        raise ValueError("PNG 헤더 길이가 올바르지 않습니다.")
    width, height, depth, color, compression, filtering, interlace = struct.unpack(">IIBBBBB", chunk)
    if (not 0 < width < 2**31 or not 0 < height < 2**31 or depth not in DEPTHS.get(color, ())
            or compression != 0 or filtering != 0 or interlace not in (0, 1)):
        raise ValueError("지원하는 PNG 헤더 형식이 아닙니다.")
    return width, height, depth, color, interlace


def read_image_data(source):
    if not source.startswith(SIGNATURE):
        raise ValueError("PNG 파일 서명이 올바르지 않습니다.")
    data = memoryview(source)
    offset = len(SIGNATURE)
    header = None
    palette = False
    first_idat = last_idat = None
    compressed = bytearray()
    while offset < len(source):
        if offset + 12 > len(source):
            raise ValueError("PNG 청크가 잘렸습니다.")
        length, kind = struct.unpack_from(">I4s", data, offset)
        end = offset + 12 + length
        if not kind.isalpha() or length >= 2**31 or end > len(source):
            raise ValueError("PNG 청크의 이름 또는 길이가 올바르지 않습니다.")
        payload = data[offset + 8:end - 4]
        checksum, = struct.unpack_from(">I", data, end - 4)
        if zlib.crc32(payload, zlib.crc32(kind)) != checksum:
            raise ValueError("PNG 청크의 CRC가 일치하지 않습니다.")

        if kind == b"IHDR" and offset == len(SIGNATURE):
            header = parse_header(payload)
        elif not header:
            raise ValueError("PNG의 첫 청크에 헤더가 없습니다.")
        elif kind == b"PLTE":
            if palette or first_idat is not None or header[3] in (0, 4) or length % 3 or not 0 < length <= 768:
                raise ValueError("PNG 팔레트 청크가 올바르지 않습니다.")
            if header[3] == 3 and length // 3 > 2 ** header[2]:
                raise ValueError("PNG 팔레트가 비트 깊이의 범위를 초과합니다.")
            palette = True
        elif kind == b"IDAT":
            if header[3] == 3 and not palette:
                raise ValueError("인덱스 PNG에 팔레트 청크가 없습니다.")
            if first_idat is None:
                first_idat = offset
            elif last_idat != offset:
                raise ValueError("PNG 이미지 데이터 청크가 연속되어 있지 않습니다.")
            compressed.extend(payload)
            last_idat = end
        elif kind == b"IEND":
            if length or end != len(source) or not compressed:
                raise ValueError("PNG 이미지 데이터 또는 끝 청크가 올바르지 않습니다.")
            return header, first_idat, last_idat, compressed
        elif kind in (b"acTL", b"fcTL", b"fdAT"):
            raise ValueError("움직이는 PNG(APNG)는 지원하지 않습니다.")
        elif kind[:1].isupper() or kind[3:].isupper() and kind not in RENDER_CHUNKS:
            raise ValueError("보존 여부를 확인할 수 없는 PNG 청크가 있습니다.")

        offset = end

    raise ValueError("PNG 끝 청크가 없습니다.")


def inflate(compressed, layout):
    expected_size = sum(stride * rows for stride, rows in layout)
    if expected_size > MAX_SCANLINE_BYTES:
        raise ValueError("PNG의 압축을 푼 이미지 데이터가 128 MiB를 초과합니다.")
    inflater = zlib.decompressobj()
    try:
        raw = inflater.decompress(compressed, expected_size + 1)
    except zlib.error as error:
        raise ValueError("PNG 이미지 데이터를 안전하게 풀 수 없습니다.") from error
    if len(raw) != expected_size or not inflater.eof or inflater.unused_data or inflater.unconsumed_tail:
        raise ValueError("PNG 이미지 데이터의 길이가 헤더와 일치하지 않습니다.")
    offset = 0
    for stride, rows in layout:
        end = offset + stride * rows
        if any(value > 4 for value in raw[offset:end:stride]):
            raise ValueError("PNG의 이미지 행 필터가 올바르지 않습니다.")
        offset = end
    return raw


def optimize_png(source: bytes) -> tuple[bytes, int, int]:
    header, start, end, compressed = read_image_data(source)
    width, height = header[:2]
    raw = inflate(compressed, scanline_layout(*header))
    smaller = zlib.compress(raw, 9)
    if len(smaller) + 12 >= end - start:
        return source, width, height
    if zlib.decompress(smaller) != raw:
        raise ValueError("PNG 이미지 데이터가 원본과 일치하지 않습니다.")
    kind = b"IDAT"
    chunk = struct.pack(">I", len(smaller)) + kind + smaller + struct.pack(">I", zlib.crc32(smaller, zlib.crc32(kind)))
    return source[:start] + chunk + source[end:], width, height

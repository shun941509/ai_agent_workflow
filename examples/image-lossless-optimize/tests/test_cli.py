import csv
import io
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def inspect_png(data):
    entries = []
    while len(data) > len(PNG_SIGNATURE):
        index = len(PNG_SIGNATURE)
        length, kind = struct.unpack_from(">I4s", data, index)
        payload = data[index + 8:index + 8 + length]
        entries.append((kind, payload))
        data = data[:index] + data[index + 12 + length:]
    return entries


def fixture(compression=0, split=True):
    width, height = 64, 32
    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    scanlines = b"".join(b"\x00" + bytes((row, 16, 127, 225)) * width for row in range(height))
    compressed = zlib.compress(scanlines, compression)
    compressed_chunks = (compressed[:7], compressed[7:]) if split else (compressed,)
    return (PNG_SIGNATURE + chunk(b"IHDR", header) + chunk(b"sRGB", b"\x00")
            + b"".join(chunk(b"IDAT", data) for data in compressed_chunks)
            + chunk(b"tEXt", b"Title\0keep original metadata") + chunk(b"IEND", b""))


class ImageLosslessCliTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="이미지 최적화 & 시험 ")
        self.addCleanup(workspace.cleanup)
        self.workspace = Path(workspace.name)
        self.project = self.workspace / "템플릿"
        shutil.copytree(ROOT, self.project, ignore=shutil.ignore_patterns("output", "__pycache__"))
        self.result_zip = self.project / "output" / "optimized-images.zip"

    def run_cli(self, *arguments):
        return subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py", *arguments],
            cwd=self.project, capture_output=True, encoding="utf-8", timeout=30,
        )

    def report(self, archive):
        return list(csv.DictReader(io.StringIO(archive.read("report.csv").decode("utf-8-sig"))))

    def decode_jpeg(self, image):
        result = subprocess.run(
            [str(self.project / "bin" / "djpeg.exe"), "-strict", "-ppm", str(image)],
            cwd=self.project, capture_output=True, timeout=20,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def test_png_copy_keeps_filtered_pixels_dimensions_and_metadata(self):
        source = self.workspace / "투명한 원본 & 샘플.png"
        original = fixture()
        source.write_bytes(original)
        result = self.run_cli(str(source))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=1", result.stdout)
        self.assertEqual(source.read_bytes(), original)

        with ZipFile(self.result_zip) as archive:
            self.assertEqual(set(archive.namelist()), {source.name, "report.csv"})
            candidate = archive.read(source.name)
            row, = self.report(archive)

        left, right = inspect_png(original), inspect_png(candidate)
        self.assertEqual(zlib.decompress(b"".join(data for kind, data in left if kind == b"IDAT")),
                         zlib.decompress(b"".join(data for kind, data in right if kind == b"IDAT")))
        self.assertEqual([entry for entry in left if entry[0] != b"IDAT"],
                         [entry for entry in right if entry[0] != b"IDAT"])
        self.assertLess(len(candidate), len(original))
        self.assertEqual({key: row[key] for key in ("filename", "format", "width", "height", "decision")}, {
            "filename": source.name, "format": "PNG", "width": "64", "height": "32", "decision": "최적화",
        })
        self.assertEqual(int(row["before_bytes"]), len(original))
        self.assertEqual(int(row["after_bytes"]), len(candidate))
        self.assertEqual(int(row["saved_bytes"]), len(original) - len(candidate))

    def test_only_verified_smaller_images_are_published_from_a_folder(self):
        folder = self.workspace / "원본 폴더"
        folder.mkdir()
        png = fixture()
        originals = {
            "already-small.png": fixture(compression=9, split=False),
            "animated.png": png[:33] + chunk(b"acTL", struct.pack(">II", 1, 0)) + png[33:],
            "damaged.png": png[:-1] + bytes((png[-1] ^ 1,)),
            "notes.txt": b"not an image",
            "valid.png": png,
        }
        for name, data in originals.items():
            (folder / name).write_bytes(data)

        result = self.run_cli(str(folder))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("rows=4", result.stdout)
        self.assertIn("최적화 1건, 원본 유지 1건, 건너뜀 0건, 실패 2건", result.stdout)
        with ZipFile(self.result_zip) as archive:
            self.assertEqual(set(archive.namelist()), {"valid.png", "report.csv"})
            rows = {row["filename"]: row for row in self.report(archive)}
        self.assertEqual(rows["already-small.png"]["decision"], "원본 유지")
        self.assertEqual(rows["already-small.png"]["before_bytes"], rows["already-small.png"]["after_bytes"])
        self.assertEqual(rows["animated.png"]["decision"], "실패")
        self.assertIn("APNG", rows["animated.png"]["detail"])
        self.assertEqual(rows["damaged.png"]["decision"], "실패")
        self.assertIn("CRC", rows["damaged.png"]["detail"])
        self.assertEqual({name: (folder / name).read_bytes() for name in originals}, originals)

    def test_jpeg_copy_decodes_to_identical_pixels_and_is_smaller(self):
        source = self.workspace / "사진 & 원본.jpg"
        original = (ROOT / "tests" / "fixtures" / "jpeg-with-metadata.jpg").read_bytes()
        source.write_bytes(original)

        result = self.run_cli(str(source))
        self.assertEqual(result.returncode, 0, result.stderr)
        with ZipFile(self.result_zip) as archive:
            candidate = archive.read(source.name)
            row, = self.report(archive)
        self.assertEqual(row["format"], "JPEG")
        self.assertEqual(row["decision"], "최적화")
        self.assertLess(len(candidate), len(original))
        self.assertEqual(source.read_bytes(), original)
        self.assertTrue(candidate.startswith(b"\xff\xd8"))
        self.assertIn(b"Exif\0\0", candidate)
        self.assertIn(b"ICC_PROFILE\0", candidate)
        copy_path = self.workspace / "최적화 사본.jpg"
        copy_path.write_bytes(candidate)
        self.assertEqual(self.decode_jpeg(source), self.decode_jpeg(copy_path))


if __name__ == "__main__":
    unittest.main()

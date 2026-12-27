"""Rebuild the local SwiftLaTeX runtime and flat TeX tree from pinned archives."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import struct
import subprocess
import sys
import tarfile

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "static" / "tools" / "tex-engine"
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / ".cache"
ARCHIVE = "https://mirrors.tuna.tsinghua.edu.cn/tex-historic-archive/systems/texlive/2023/tlnet-final/archive/"
SUFFIXES = ".tfm .pfb .sty .ini .cfg .trsl .def .ltx .clo .cls .dfu .tex .fd .map .dat".split()
UNICODE_FILES = {"UnicodeData.txt", "CaseFolding.txt", "SpecialCasing.txt", "GraphemeBreakProperty.txt"}


def fetch(name, expected):
    path = CACHE / name
    if not path.is_file():
        base = ARCHIVE if name.endswith(".tar.xz") else "https://www.swiftlatex.com/"
        subprocess.run(["curl", "--fail", "--location", "--retry", "2", "--max-time", "90",
                        "--output", str(path), base + name], check=True)
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("Checksum mismatch: " + name)
    return data


def pack(files):
    directory = json.dumps([(name, len(files[name])) for name in sorted(files)]).encode()
    return struct.pack("<I", len(directory)) + directory + b"".join(files[key] for key in sorted(files))


def build():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    files = {}
    packages = []
    for line in (HERE / "inputs.sha256").read_text().splitlines():
        checksum, name = line.split()
        data = fetch(name, checksum)
        if name.endswith(".wasm"):
            (OUT / name).write_bytes(data)
            continue
        if name.endswith(".js"):
            # Only keep Emscripten's generated runtime. worker.js replaces the
            # remote package lookup and the general-purpose FS message API.
            start = data.index(b"var moduleOverrides=")
            (OUT / "runtime.js").write_bytes(
                b"// SwiftLaTeX PDFTeX 0.3.0, runtime section only. See NOTICE.txt.\n"
                + data[start:].rstrip() + b"\n"
            )
            continue
        with tarfile.open(fileobj=io.BytesIO(data)) as archive:
            for member in archive:
                if not member.isfile():
                    continue
                path = Path(member.name)
                if path.suffix == ".tlpobj":
                    info = archive.extractfile(member).read().decode().splitlines()
                    license_id = next((s.split(" ", 1)[1] for s in info if s.startswith("catalogue-license ")),
                                      "see file headers")
                    packages.append(f"{path.stem}: {license_id}")
                if path.suffix not in SUFFIXES and path.name not in UNICODE_FILES:
                    continue
                if path.name in files:
                    raise ValueError("Duplicate TeX filename: " + path.name)
                files[path.name] = archive.extractfile(member).read()
    files["pdftex.map"] = b"\n".join(files[key + ".map"] for key in
        ["cm", "cmextra", "latxfont", "symbols", "euler", "cyrillic", "stmaryrd", "wasy", "esint"])
    fmt = subprocess.check_output(["node", str(HERE / "build-format.cjs")], input=pack(files))
    if len(fmt) < 1_000_000:
        raise ValueError("Invalid pdfLaTeX format")
    # Group bytes by position within each 8-byte word before gzip (1.8 vs 5.8 MB).
    files["swiftlatexpdftex.fmt"] = b"".join(fmt[i::8] for i in range(8))
    packed = pack(files)
    (OUT / "texlive.bin").write_bytes(gzip.compress(packed, compresslevel=9, mtime=0))
    (OUT / "PACKAGES.txt").write_text("\n".join(sorted(packages)) + "\n")
    print(f"{len(files)} files, {len(packages)} packages, {(OUT / 'texlive.bin').stat().st_size:,} bytes")


if __name__ == "__main__":
    build()

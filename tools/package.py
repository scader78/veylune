"""Produce a portable game ZIP with deterministic paths, timestamps and permissions."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "VEYLUNE.html": ROOT / "VEYLUNE.html",
    "遊び方.txt": ROOT / "docs" / "遊び方.txt",
    "licenses/three.txt": ROOT / "public" / "licenses" / "three.txt",
    "licenses/shippori-mincho.txt": ROOT / "public" / "licenses" / "shippori-mincho.txt",
}


def package():
    data = {name: source.read_bytes() for name, source in FILES.items()}
    if not all(data.values()) or b'id="third-party-notices"' not in data["VEYLUNE.html"]:
        raise ValueError("Run npm run offline first.")
    output = ROOT / "VEYLUNE.zip"
    with ZipFile(output, "w") as archive:
        for name, content in data.items():
            info = ZipInfo(name, date_time=(2026, 12, 19, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=6)
    with ZipFile(output) as archive:
        if archive.testzip() or {name: archive.read(name) for name in archive.namelist()} != data:
            raise ValueError("Archive verification failed.")
    print(f"{output.name}  {output.stat().st_size:,} bytes  {len(data)} files verified")


if __name__ == "__main__":
    package()

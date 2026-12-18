"""Offline integration tests. Build a fresh source archive and check its Django API."""

import tempfile, zipfile, json, io, subprocess, sys, os
from pathlib import Path
import run
from studio.engine import bundle, compile_models
from django.test import Client
from django.core.files.uploadedfile import SimpleUploadedFile

c = Client(HTTP_HOST="localhost")
assert c.get("/").status_code == 200
for args in [
    {
        "file": SimpleUploadedFile(
            "students.csv", Path("examples/Students.csv").read_bytes()
        )
    },
    {"text": "Student with name, email unique, age"},
]:
    result = c.post("/studio/import/", args).json()["fields"]
    assert result[1]["type"] == "email"
from openpyxl import Workbook

wb = Workbook()
wb.active.append(["Name", "Age"])
wb.active.append(["Example", 25])
buf = io.BytesIO()
wb.save(buf)
assert (
    c.post(
        "/studio/import/", {"file": SimpleUploadedFile("sample.xlsx", buf.getvalue())}
    ).json()["fields"][1]["type"]
    == "number"
)
bp = json.loads(Path("examples/vibe.json").read_text())
source = compile_models(bp)
assert "IntegerField" in source and "unique=True" in source
with tempfile.TemporaryDirectory() as folder:
    with zipfile.ZipFile(io.BytesIO(bundle(bp))) as z:
        z.extractall(folder)
    Path(folder, "check_vibe.py").write_bytes(
        Path("examples/check_vibe.py").read_bytes()
    )
    subprocess.run(
        [sys.executable, "check_vibe.py"],
        cwd=folder,
        check=True,
        env={k: v for k, v in os.environ.items() if not k.startswith("PG")},
    )
bp["pages"][0]["fields"][0]["key"] = "bad-key"
try:
    compile_models(bp)
except ValueError:
    pass
else:
    raise AssertionError("Invalid model identifier accepted")
print("Text, CSV, XLSX, model checks and exported app tests passed.")

import io, re, csv, subprocess, zipfile, shutil


def extract(req):
    file = req.FILES.get("file")
    text = req.POST.get("text", "")
    rows = []
    if req.POST.get("ai"):
        if file or not text.strip():
            raise ValueError("Use typed requirements only for local AI.")
        return ask(text)
    if file:
        if file.size > 6000000:
            raise ValueError("6 MB limit")
        ext = file.name.split(".")[-1].lower()
        if ext == "xlsx":
            import openpyxl

            with zipfile.ZipFile(file) as book:
                if sum(i.file_size for i in book.infolist()) > 30000000:
                    raise ValueError("Workbook too large")
            file.seek(0)
            wb = openpyxl.load_workbook(
                file, read_only=True, data_only=True, keep_links=False
            )
            rows = list(
                wb.active.iter_rows(
                    values_only=True,
                    max_row=12,
                    max_col=min(wb.active.max_column or 80, 80),
                )
            )
            wb.close()
        elif ext == "csv":
            rows = list(csv.reader(io.StringIO(file.read().decode("utf-8-sig"))))[:12]
        elif ext == "pdf":
            from pypdf import PdfReader

            text = " ".join((p.extract_text() or "") for p in PdfReader(file).pages[:4])
        elif ext in ("jpg", "jpeg", "png", "webp"):
            from PIL import Image

            if not shutil.which("tesseract"):
                raise ValueError(
                    "Install Tesseract OCR and add it to PATH for image import."
                )
            im = Image.open(file)
            if im.width * im.height > 14000000:
                raise ValueError("Image too large")
            buf = io.BytesIO()
            im.convert("RGB").save(buf, "PNG")
            text = subprocess.run(
                ["tesseract", "stdin", "stdout", "--psm", "6"],
                input=buf.getvalue(),
                capture_output=True,
                timeout=18,
                check=True,
            ).stdout.decode()
        elif ext == "txt":
            text = file.read().decode("utf8")
        else:
            raise ValueError("Unsupported file")
    if rows:
        labels = rows[0]
    else:
        text = text[:6000]
        text = re.split(
            r"\b(?:fields?|with|including|collect)\b\s*:?\s*", text, flags=re.I
        )[-1]
        labels = re.split(r"[,;\n]|\band\b", text, flags=re.I)
    fields = []
    for i, s in enumerate(labels[:80]):
        if not s:
            continue
        label = re.sub(r"\b(required|optional|unique)\b", "", str(s), flags=re.I).strip(
            " :*.-_[]()"
        )
        if not label or label.lower() in ("submit", "register", "save", "cancel"):
            continue
        vals = [
            str(row[i])
            for row in rows[1:]
            if len(row) > i and row[i] != None and row[i] != ""
        ]
        t = "text"
        if re.search("e-?mail", label, re.I) or vals and "@" in vals[0]:
            t = "email"
        elif re.search(r"date|dob", label, re.I):
            t = "date"
        elif re.search(r"phone|mobile|code|roll|postal|\bid\b", label, re.I):
            pass
        elif (
            re.search(
                r"\bage\b|price|salary|quantity|size|marks|amount|score", label, re.I
            )
            or vals
            and all(re.fullmatch(r"-?\d+(\.\d+)?", v) for v in vals)
        ):
            t = "number"
        elif re.search("notes|address|description", label, re.I):
            t = "textarea"
        fields.append(
            dict(
                label=label[:55],
                type=t,
                required="optional" not in str(s).lower(),
                unique="unique" in str(s).lower(),
            )
        )
    if not fields:
        raise ValueError("No fields found. Try a CSV header or a comma-separated list.")
    return {"fields": fields}


def ask(text):
    import os, json, urllib.request

    model = os.environ.get("DEVCANVAS_MODEL", "")
    if not model:
        raise ValueError(
            "Set DEVCANVAS_MODEL to your installed Ollama model and restart. Or uncheck local AI."
        )
    prompt = (
        "Extract editable fields for one data-entry form. Return only a JSON object with fields array, each object has label (string), type (text/email/number/textarea/date/checkbox), required and unique (booleans). Requirements: "
        + text[:4000]
    )
    payload = json.dumps(
        dict(model=model, prompt=prompt, format="json", stream=False)
    ).encode()
    with urllib.request.urlopen(
        urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            payload,
            {"Content-Type": "application/json"},
        ),
        timeout=90,
    ) as res:
        items = json.loads(json.load(res)["response"])["fields"]
    result = []
    for f in items[:40]:
        if (
            isinstance(f, dict)
            and isinstance(f.get("label"), str)
            and f["label"].strip()
        ):
            result.append(
                dict(
                    label=f["label"][:55],
                    type=(
                        f.get("type")
                        if f.get("type")
                        in ["text", "email", "number", "textarea", "date", "checkbox"]
                        else "text"
                    ),
                    required=f.get("required") is True,
                    unique=f.get("unique") is True,
                )
            )
    if not result:
        raise ValueError("Model returned no fields.")
    return {"fields": result}

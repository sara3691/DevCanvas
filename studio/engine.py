"""A small deterministic compiler. Never evaluate uploaded source or formulas."""

import io, json, keyword, math, os, re, time, zipfile, sqlite3
from pathlib import Path
from django.urls import path
from django.http import JsonResponse, HttpResponse
from django.db.models import Model
from django.views.decorators.http import require_POST
from .imports import extract


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def compile_models(bp):
    pages = bp["pages"]
    check(0 < len(pages) <= 30, "Choose 1–30 pages.")
    ids = [p["id"] for p in pages]
    check(
        len(set(ids)) == len(ids)
        and all(re.fullmatch("[a-z][a-z0-9_]{0,35}", i) for i in ids),
        "Invalid page IDs",
    )
    code = [
        "# Generated from blueprint.json. Database columns use the API keys.",
        "from django.db import models",
        "",
    ]
    names = {p["id"]: "Entity" + str(i + 1) for i, p in enumerate(pages)}
    for p in pages:
        code += [
            "class " + names[p["id"]] + "(models.Model):",
            "    class Meta:",
            "        app_label = 'generated'",
            f"        db_table = 'dc_{p['id']}'",
            "",
        ]
        used = set(dir(Model)) | {
            "id",
            "pk",
            "objects",
            "clean",
            "save",
            "delete",
            "validate_unique",
        }
        check(0 < len(p["fields"]) <= 80, "Each page needs 1–80 fields.")
        types = {}
        for f in p["fields"]:
            key = f["key"]
            check(
                re.fullmatch("[a-z][a-z0-9_]{0,39}", key)
                and key not in used
                and "__" not in key
                and not key.endswith("_")
                and not keyword.iskeyword(key),
                "Rename duplicate or reserved API key: " + key,
            )
            check(f["label"].strip(), "Provide a field label.")
            t = f["type"]
            used.add(key)
            types[f["id"]] = t
            field = dict(
                text="CharField(max_length=255",
                email="EmailField(max_length=254",
                number="IntegerField(" if f.get("integer") else "FloatField(",
                date="DateField(",
                select="CharField(max_length=255",
                textarea="TextField(",
                checkbox="BooleanField(",
            ).get(t)
            if t == "relation":
                check(
                    f.get("target") in ids and f["target"] != p["id"],
                    "Choose another table for " + key,
                )
                check(key + "_id" not in used, "Relation key conflict")
                used.add(key + "_id")
                field = f"ForeignKey('{names[f['target']]}', on_delete=models.PROTECT, related_name='+', db_column={key!r}"
            check(field, "Unknown field type")
            args = [f"verbose_name={f['label']!r}"]
            if not f["required"]:
                args += ["null=True", "blank=True"]
            if f.get("unique"):
                args += ["unique=True"]
            if t == "select":
                options = f["options"]
                check(
                    options
                    and all(isinstance(s, str) and 0 < len(s) <= 255 for s in options),
                    "Provide valid dropdown options",
                )
                args.append("choices=" + repr([(s, s) for s in options]))
            code.append(
                "    "
                + key
                + " = models."
                + field
                + ("" if field.endswith("(") else ", ")
                + ", ".join(args)
                + ")"
            )
        check(len(types) == len(p["fields"]), "Duplicate field IDs")
        for r in p["rules"]:
            check(
                r["field"] in types
                and r["op"] in ["=", "!=", ">", "<"]
                and r["message"].strip(),
                "Incomplete validation rule.",
            )
            if types[r["field"]] == "number":
                check(math.isfinite(float(r["value"])), "Use a numeric rule value")
        code.append("")
    code.append(
        "tables = {" + ", ".join(repr(k) + ": " + v for k, v in names.items()) + "}"
    )
    return "\n".join(code) + "\n"


def bundle(bp):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for src in [
            "run.py",
            "index.html",
            "Start.bat",
            "runtime/app.css",
            "runtime/app.js",
            "runtime/App.jsx",
            "runtime/main.jsx",
            "runtime/package.json",
            "runtime/README.md",
            "THIRD_PARTY.txt",
        ]:
            z.write(src, Path(src).name)
        z.writestr("generated/__init__.py", "")
        z.writestr("generated/models.py", compile_models(bp))
        z.writestr("requirements.txt", "Django>=5.2,<7\n")
        z.writestr("blueprint.json", json.dumps(bp, ensure_ascii=False, indent=2))
        z.writestr(
            "API.md",
            "# "
            + bp["name"]
            + "\n\nGET list, POST create. Append <id>/ for GET, PUT or DELETE. Send X-CSRFToken from the csrftoken cookie. Relation inputs take integer IDs.\n\n"
            + "\n".join(
                "- "
                + p["title"]
                + " `/api/"
                + p["id"]
                + "/` — "
                + ", ".join(f["key"] for f in p["fields"])
                for p in bp["pages"]
            ),
        )
    return out.getvalue()


STUDIO_DB = str(Path("/tmp/studio.db") if os.environ.get("VERCEL") else "studio.db")


@require_POST
def action(req, mode):
    try:
        if mode == "import":
            return JsonResponse(extract(req))
        bp = json.loads(req.body)
        if mode == "save":
            with sqlite3.connect(STUDIO_DB) as db:
                db.execute(
                    "CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, updated REAL, body TEXT)"
                )
                db.execute(
                    "INSERT OR REPLACE INTO projects VALUES(?,?,?)",
                    (bp["id"], time.time(), json.dumps(bp)),
                )
            return JsonResponse({"ok": True})
        if mode == "list":
            with sqlite3.connect(STUDIO_DB) as db:
                db.execute(
                    "CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, updated REAL, body TEXT)"
                )
                return JsonResponse(
                    [
                        json.loads(row[0])
                        for row in db.execute(
                            "SELECT body FROM projects ORDER BY updated DESC"
                        )
                    ],
                    safe=False,
                )
        if mode == "code":
            return JsonResponse({"code": compile_models(bp)})
        if mode == "export":
            return HttpResponse(bundle(bp), content_type="application/zip")
        raise ValueError("Invalid action")
    except Exception as e:
        return JsonResponse(
            {"error": str(e)[:240] or "Check input format."}, status=400
        )


routes = [path("studio/<slug:mode>/", action)]

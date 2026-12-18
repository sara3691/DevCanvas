"""Local Django entry point shared by the editor and standalone exports."""

import os, sys, json, secrets, re, mimetypes
from pathlib import Path

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
studio = (ROOT / "studio").is_dir()
on_vercel = bool(os.environ.get("VERCEL"))
from django.conf import settings

db = {
    "ENGINE": "django.db.backends.sqlite3",
    "NAME": (Path("/tmp") if on_vercel else ROOT) / "records.sqlite3",
}
if not studio and os.getenv("PGDATABASE"):
    db = {
        "ENGINE": "django.db.backends.postgresql",
        **{
            k: os.getenv("PG" + v, "")
            for k, v in [
                ("NAME", "DATABASE"),
                ("HOST", "HOST"),
                ("USER", "USER"),
                ("PASSWORD", "PASSWORD"),
                ("PORT", "PORT"),
            ]
        },
    }
settings.configure(
    SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(),
    DEBUG=False,
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["*"] if on_vercel else ["127.0.0.1", "localhost"],
    SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
    USE_X_FORWARDED_HOST=on_vercel,
    CSRF_TRUSTED_ORIGINS=["https://*.vercel.app"] if on_vercel else [],
    DATABASES={"default": db},
    INSTALLED_APPS=[] if studio else ["generated"],
    MIDDLEWARE=[
        "django.middleware.csrf.CsrfViewMiddleware",
        "django.middleware.clickjacking.XFrameOptionsMiddleware",
    ],
    DATA_UPLOAD_MAX_MEMORY_SIZE=12000000,
    DEFAULT_AUTO_FIELD="django.db.models.AutoField",
)
import django

django.setup()
from django.urls import path
from django.http import HttpResponse, JsonResponse, FileResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.db import connection, transaction, IntegrityError
from django.core.exceptions import ValidationError
from django.db.models.deletion import ProtectedError
from django.core.management import execute_from_command_line


@ensure_csrf_cookie
def home(req):
    return FileResponse(open("index.html", "rb"), content_type="text/html")


def asset(req, file):
    if file not in ("app.js", "app.css", "blueprint.json") or not Path(file).exists():
        return HttpResponse(status=404)
    return FileResponse(
        open(file, "rb"),
        content_type={
            "js": "text/javascript",
            "css": "text/css",
            "json": "application/json",
        }[file.split(".")[-1]],
    )


urlpatterns = [path("", home), path("assets/<str:file>", asset)]
if studio:
    from studio.engine import routes

    urlpatterns += routes
else:
    from generated import models

    schema = json.loads(Path("blueprint.json").read_text(encoding="utf8"))
    pages = {p["id"]: p for p in schema["pages"]}

    def records(req, page, pk=None):
        if page not in pages:
            return HttpResponse(status=404)
        table = models.tables[page]
        p = pages[page]

        def fail(msg):
            return JsonResponse({"error": msg}, status=400)

        try:
            with transaction.atomic():
                if req.method == "GET":
                    rows = table.objects.order_by("-pk").values()

                    def output(item):
                        for field in p["fields"]:
                            if field["type"] == "relation":
                                k = field["key"]
                                item[k] = item.pop(k + "_id")
                        return item

                    return JsonResponse(
                        (
                            [output(item) for item in rows]
                            if pk is None
                            else output(rows.get(pk=pk))
                        ),
                        safe=False,
                    )
                if pk is not None and req.method == "DELETE":
                    table.objects.get(pk=pk).delete()
                    return JsonResponse({"ok": True})
                if req.method != ("POST" if pk is None else "PUT"):
                    return HttpResponse(status=405)
                row = table() if pk is None else table.objects.get(pk=pk)
                data = json.loads(req.body)
                if not isinstance(data, dict):
                    return fail("Expected a JSON object")
                for f in p["fields"]:
                    key = f["key"]
                    v = data.get(key)
                    if isinstance(v, str):
                        v = v.strip()
                    if v is None or v == "":
                        if f["required"]:
                            return fail(f["label"] + " is required")
                        v = None
                    elif f["type"] == "checkbox" and (
                        type(v) != bool or (f["required"] and not v)
                    ):
                        return fail("Check " + f["label"])
                    elif f["type"] == "number":
                        if isinstance(v, bool):
                            return fail("Expected number")
                        v = float(v)
                        if f.get("integer"):
                            if not v.is_integer() or abs(v) > 2147483647:
                                return fail("Expected a whole number in range")
                            v = int(v)
                        if not (-1e100 < v < 1e100):
                            return fail("Invalid number")
                    elif f["type"] == "relation":
                        v = int(str(v))
                    elif not isinstance(v, str):
                        return fail(f["label"] + " must be text")
                    setattr(row, key + ("_id" if f["type"] == "relation" else ""), v)
                row.full_clean()
                for r in p["rules"]:
                    f = next(f for f in p["fields"] if f["id"] == r["field"])
                    a = getattr(
                        row, f["key"] + ("_id" if f["type"] == "relation" else "")
                    )
                    if a is None:
                        continue
                    b = r["value"].strip()
                    if f["type"] == "number":
                        b = float(b)
                    elif isinstance(a, bool):
                        a = str(a).lower()
                    else:
                        a = str(a)
                    if {"=": a == b, "!=": a != b, ">": a > b, "<": a < b}[r["op"]]:
                        return fail(r["message"])
                row.save()
                return JsonResponse({"id": row.pk})
        except table.DoesNotExist:
            return HttpResponse(status=404)
        except ProtectedError:
            return fail("Record is referenced on another page.")
        except IntegrityError:
            return fail("Duplicate or invalid reference.")
        except ValidationError as e:
            return fail(" ".join(e.messages))
        except (TypeError, ValueError, OverflowError):
            return fail("Invalid field value.")

    urlpatterns += [
        path("api/<slug:page>/", records),
        path("api/<slug:page>/<int:pk>/", records),
    ]
    if __name__ == "__main__":
        existing = connection.introspection.table_names()
        with connection.schema_editor() as editor:
            for model in models.tables.values():
                if model._meta.db_table not in existing:
                    editor.create_model(model)
if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else (8000 if studio else 8100)
    print("Open http://127.0.0.1:%d/" % port, flush=True)
    execute_from_command_line(
        [
            sys.argv[0],
            "runserver",
            "127.0.0.1:" + str(port),
            "--noreload",
            "--skip-checks",
        ]
    )

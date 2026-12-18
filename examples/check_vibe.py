import json, sys
from pathlib import Path
import run
from django.db import connection
from django.test import Client
from generated.models import tables
import tempfile

connection.close()
connection.settings_dict["NAME"] = ":memory:"
with connection.schema_editor() as e:
    for t in tables.values():
        e.create_model(t)
c = Client(HTTP_HOST="localhost")
assert c.get("/").status_code == 200
url = "/api/" + run.schema["pages"][0]["id"] + "/"


def submit(d):
    return c.post(url, data=d, content_type="application/json")


data = dict(
    full_name="Test",
    email_address="x@example.com",
    college="Vysya",
    department="MCA",
    event="Quiz",
    team_size=2,
)
assert submit(dict(data, team_size=5)).status_code == 400
assert submit(dict(data, team_size=1.5)).status_code == 400
r = submit(data)
print(r.status_code, r.content)
assert r.status_code == 200
assert submit(data).status_code == 400
assert c.get(url).json()[0]["event"] == "Quiz"
item = url + "1/"
assert (
    c.put(item, dict(data, team_size=3), content_type="application/json").status_code
    == 200
)
assert c.get(item).json()["team_size"] == 3
assert c.delete(item).status_code == 200 and c.get(url).json() == []
print("CRUD, team size and duplicate tests passed.")

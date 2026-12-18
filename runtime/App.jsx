import React, { useState, useEffect, useRef } from "react";
import {
  Pencil,
  Trash2,
  Plus,
  ArrowRight,
  Database,
  FileText,
} from "lucide-react";
export function Banner({ bp }) {
  const ref = useRef();
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, 1200, 260);
    for (let i = 0; i < 60; i++) {
      ctx.beginPath();
      for (let x = 0; x <= 1200; x += 4) {
        let y =
          158 +
          0.84 * i +
          Math.sin(x * 0.0076 + i * 0.027) * 96 +
          Math.cos(x * 0.003 - i * 0.018) * 61;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(210,204,255," + (0.23 + i * 0.007) + ")";
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
  }, [bp.color]);
  return (
    <div className="banner">
      <canvas ref={ref} width="1200" height="260" />
      <div>
        <small>{bp.kicker}</small>
        <strong>{bp.banner}</strong>
      </div>
    </div>
  );
}
export function Field({ f, v, set, rows = {}, bp, design = false }) {
  const props = {
    "aria-label": f.label,
    placeholder: f.placeholder || "Enter " + f.label.toLowerCase(),
    value: v ?? "",
    onChange: (e) => set?.(e.target.value),
    required: f.required,
    readOnly: design,
  };
  const linked = bp.pages.find((p) => p.id === f.target);
  return (
    <label className="inputfield">
      <span>
        {f.label}
        {f.required && <b> *</b>}
      </span>
      {f.type === "select" || f.type === "relation" ? (
        <select {...props}>
          <option value="">
            {f.placeholder || "Select " + f.label.toLowerCase()}
          </option>
          {f.type === "select"
            ? f.options.map((o) => <option key={o}>{o}</option>)
            : (rows[f.target] || []).map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {String(r[linked?.fields[0]?.key] ?? "")}
                </option>
              ))}
        </select>
      ) : f.type === "textarea" ? (
        <textarea {...props} />
      ) : f.type === "checkbox" ? (
        <input
          aria-label={f.label}
          type="checkbox"
          checked={!!v}
          required={f.required}
          onChange={(e) => set?.(e.target.checked)}
        />
      ) : (
        <input
          type={f.type}
          step={f.type === "number" ? (f.integer ? "1" : "any") : undefined}
          {...props}
        />
      )}
    </label>
  );
}
export async function call(url, method = "GET", body) {
  const res = await fetch(url, {
    method,
    headers: {
      "X-CSRFToken": document.cookie.match(/csrftoken=([^;]+)/)?.[1] || "",
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  if (res.ok && url.includes("/export/")) return res.blob();
  const data = await res.json().catch(() => {
    throw Error("Request failed (" + res.status + ")");
  });
  if (!res.ok) throw Error(data.error || "Request failed");
  return data;
}
export default function App({ bp, preview = false, start }) {
  const [id, choose] = useState(start || bp.pages[0].id),
    [rows, store] = useState({}),
    [data, fill] = useState({}),
    [editing, edit] = useState(null),
    [list, toggle] = useState(false),
    [msg, note] = useState("");
  const page = bp.pages.find((p) => p.id === id),
    records = rows[id] || [],
    url = "/api/" + id + "/";
  async function load() {
    if (!preview)
      store(
        Object.fromEntries(
          await Promise.all(
            bp.pages.map(async (p) => [p.id, await call("/api/" + p.id + "/")]),
          ),
        ),
      );
  }
  useEffect(() => {
    load().catch((e) => note(e.message));
  }, []);
  function reset(l) {
    toggle(l);
    fill({});
    edit(null);
    note("");
  }
  async function save(e) {
    e.preventDefault();
    try {
      let obj = {};
      for (const f of page.fields) {
        let val = data[f.key] ?? (f.type === "checkbox" ? false : "");
        if (typeof val === "string") val = val.trim();
        if (f.required && (val === "" || val === false))
          throw Error(f.label + " is required");
        if (val !== "" && ["number", "relation"].includes(f.type))
          val = Number(val);
        obj[f.key] = val === "" ? null : val;
        if (!preview || val === "") continue;
        if (
          f.unique &&
          records.some((r) => r.id !== editing && r[f.key] === val)
        )
          throw Error(f.label + " already exists");
        for (const rule of page.rules.filter((r) => r.field === f.id)) {
          let b = f.type === "number" ? Number(rule.value) : rule.value.trim(),
            a = f.type === "number" ? val : String(val);
          if ({ "=": a === b, "!=": a !== b, ">": a > b, "<": a < b }[rule.op])
            throw Error(rule.message);
        }
      }
      if (preview)
        store({
          ...rows,
          [id]: [
            {
              ...obj,
              id: editing || Math.max(0, ...records.map((r) => r.id)) + 1,
            },
            ...records.filter((r) => r.id !== editing),
          ],
        });
      else {
        await call(
          url + (editing ? editing + "/" : ""),
          editing ? "PUT" : "POST",
          obj,
        );
        await load();
      }
      reset(true);
      note("Record saved");
    } catch (err) {
      note(err.message);
    }
  }
  async function del(row) {
    if (!confirm("Delete this record?")) return;
    try {
      if (preview) {
        if (
          bp.pages.some((p) =>
            p.fields.some(
              (f) =>
                f.type === "relation" &&
                f.target === id &&
                rows[p.id]?.some((r) => r[f.key] === row.id),
            ),
          )
        )
          throw Error("Record is referenced on another page.");
        store({ ...rows, [id]: records.filter((r) => r.id !== row.id) });
      } else {
        await call(url + row.id + "/", "DELETE");
        await load();
      }
      note("Record deleted");
    } catch (e) {
      note(e.message);
    }
  }
  return (
    <div className="live" style={{ "--accent": bp.color }}>
      <nav>
        {bp.pages.map((p) => (
          <button
            key={p.id}
            className={p.id === id ? "chosen" : ""}
            onClick={() => {
              choose(p.id);
              reset(false);
            }}
          >
            {p.title}
          </button>
        ))}
      </nav>
      <div className="paper">
        {bp.banner && <Banner bp={bp} />}
        <div className="pad">
          <div className="row">
            <h2>{page.title}</h2>
            <button onClick={() => reset(!list)}>
              {list ? <Plus /> : <Database />}
              {list ? "New" : "Records (" + records.length + ")"}
            </button>
          </div>
          {msg && <p role="status">{msg}</p>}
          {list ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    {page.fields.map((f) => (
                      <th key={f.id}>{f.label}</th>
                    ))}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((row) => (
                    <tr key={row.id}>
                      <td>{row.id}</td>
                      {page.fields.map((f) => (
                        <td key={f.id}>
                          {String(row[f.key] ?? row[f.key + "_id"] ?? "—")}
                        </td>
                      ))}
                      <td>
                        <button
                          aria-label="Edit record"
                          onClick={() => {
                            reset(false);
                            let o = { ...row };
                            for (let f of page.fields)
                              if (f.type === "relation")
                                o[f.key] = row[f.key] ?? row[f.key + "_id"];
                            fill(o);
                            edit(row.id);
                          }}
                        >
                          <Pencil />
                        </button>
                        <button
                          aria-label="Delete record"
                          onClick={() => del(row)}
                        >
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!records.length && <p>No records yet.</p>}
            </div>
          ) : (
            <form onSubmit={save} className="fields">
              {page.fields.map((f) => (
                <div className={f.full ? "full" : ""} key={f.id}>
                  <Field
                    f={f}
                    v={data[f.key]}
                    set={(v) => fill({ ...data, [f.key]: v })}
                    rows={rows}
                    bp={bp}
                  />
                </div>
              ))}
              <button className="submit full">
                {editing ? "Save changes" : page.submit} <ArrowRight />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

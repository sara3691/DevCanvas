import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Pencil,
  PanelsTopLeft,
  Plus,
  ChevronDown,
  MousePointer2,
  Settings2,
  PanelTop,
  Smartphone,
  Monitor,
  Tablet,
  ChevronRight,
  Layers,
  Type,
  Mail,
  Hash,
  AlignLeft,
  CalendarDays,
  SquareCheck,
  ChevronDownSquare,
  Link2,
  Download,
  Play,
  RotateCcw,
  Undo2,
  Redo2,
  Code2,
  Database,
  Workflow,
  Ellipsis,
  GripVertical,
  Trash2,
  Copy,
  X,
  FileText,
  FileUp,
  Check,
  Folder,
  Palette,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Save,
  Search,
  CloudCheck,
  Table2,
  FileCode2,
  PanelLeft,
  PanelRight,
  ArrowDownToLine,
  Maximize2,
  Minus,
  Rows3,
  Command,
} from "lucide-react";
import App, { Banner, Field, call } from "../runtime/App";
import { field, fresh, page, uid, keyOf } from "./seed";
const types = {
  text: ["Text", Type],
  email: ["Email", Mail],
  number: ["Number", Hash],
  select: ["Dropdown", ChevronDownSquare],
  date: ["Date", CalendarDays],
  textarea: ["Text area", AlignLeft],
  checkbox: ["Checkbox", SquareCheck],
  relation: ["Relation", Link2],
};
const entries = Object.entries;
const modes = {
  Design: PanelsTopLeft,
  Database: Database,
  Rules: Workflow,
  Code: Code2,
};
const colors = [
  "#6246ed",
  "#155acd",
  "#137861",
  "#b13662",
  "#b94f13",
  "#1e293b",
];
const api = (op, data = {}) => call("/studio/" + op + "/", "POST", data);
const Button = ({ icon: I, title, ...rest }) => (
  <button className="icon" title={title} aria-label={title} {...rest}>
    <I />
  </button>
);
function Input({ label, value, set, options, ...props }) {
  return (
    <label className="control">
      <span>{label}</span>
      {options ? (
        <select value={value} onChange={(e) => set(e.target.value)}>
          {options.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
      ) : (
        <input
          value={value || ""}
          onChange={(e) => set(e.target.value)}
          {...props}
        />
      )}
    </label>
  );
}
function Switch({ label, value, set }) {
  return (
    <div className="row option">
      {label}
      <button
        role="switch"
        aria-label={label}
        aria-checked={value}
        onClick={() => set(!value)}
      >
        <i />
      </button>
    </div>
  );
}
function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function Studio() {
  const [bp, update] = state(null),
    [pid, selectPage] = state(""),
    [fid, select] = state(""),
    [mode, tab] = state("Design"),
    [modal, show] = state(""),
    [device, size] = state(0),
    [notice, say] = state(""),
    [save, status] = state("Saving"),
    [code, source] = state(""),
    [projects, catalog] = state([]),
    [panel, side] = state(""),
    [zoom, scale] = state(100),
    [format, view] = state("Django models");
  const back = useRef([]),
    forward = useRef([]),
    drag = useRef(null),
    timer = useRef(),
    queue = useRef(Promise.resolve()),
    history = useRef(null);
  function toast(t) {
    clearTimeout(timer.current);
    say(t);
    timer.current = setTimeout(() => say(""), 4200);
  }
  function open(b) {
    back.current = [];
    forward.current = [];
    history.current = null;
    update(b);
    go(b.pages[0]);
    show("");
    tab("Design");
    side("");
  }
  function go(p) {
    selectPage(p.id);
    select(p.fields[0]?.id || "");
  }
  useEffect(() => {
    api("list")
      .then((list) =>
        open(
          list.find((x) => x.id === localStorage.current) ||
            list[0] ||
            fresh("Vibe Symposium", true),
        ),
      )
      .catch((e) => say(e.message));
  }, []);
  useEffect(() => {
    if (!bp) return;
    localStorage.current = bp.id;
    status("Saving");
    const task = (queue.current = queue.current
      .then(() => api("save", bp))
      .catch((e) => {
        status("Save failed");
        toast(e.message);
        return null;
      }));
    task.then((ok) => {
      if (ok && task === queue.current) status("Saved");
    });
  }, [bp]);
  useEffect(() => {
    if (bp && mode === "Code") {
      let live = true;
      api("code", bp)
        .then((o) => {
          if (live) source(o.code);
        })
        .catch((e) => source(e.message));
      return () => {
        live = false;
      };
    }
  }, [bp, mode]);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") {
        show("");
        side("");
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key === "z" &&
        !/INPUT|TEXTAREA/.test(e.target.tagName)
      ) {
        e.preventDefault();
        undo(e.shiftKey);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!bp) return <p>{notice || "Opening workspace…"}</p>;
  const p = bp.pages.find((x) => x.id === pid) || bp.pages[0],
    f = p.fields.find((x) => x.id === fid),
    idx = p.fields.indexOf(f);
  function change(obj) {
    back.current = [...back.current.slice(-59), bp];
    forward.current = [];
    update({ ...bp, ...obj });
  }
  function patch(obj) {
    change({ pages: bp.pages.map((x) => (x === p ? { ...x, ...obj } : x)) });
  }
  function setF(obj) {
    patch({ fields: p.fields.map((x) => (x === f ? { ...x, ...obj } : x)) });
  }
  function undo(next) {
    const a = next ? forward : back,
      b = next ? back : forward;
    if (!a.current.length) return;
    b.current.push(bp);
    let prev = a.current.pop();
    update(prev);
    if (!prev.pages.find((x) => x.id === pid)) go(prev.pages[0]);
  }
  function add(type, at = p.fields.length, copy) {
    let item = copy
      ? { ...copy, id: uid(), label: copy.label + " copy" }
      : field(types[type][0] + " field", type, "", ["Option 1", "Option 2"]);
    if (type === "relation" && !copy) {
      item.target = bp.pages.find((t) => t !== p)?.id || "";
      if (!item.target)
        return toast("Create a second page before adding a relation.");
    }
    let base = keyOf(item.label),
      n = 1;
    item.key = base;
    while (p.fields.some((x) => x.key === item.key))
      item.key = base + "_" + ++n;
    let arr = p.fields.slice();
    arr.splice(at, 0, item);
    patch({ fields: arr });
    select(item.id);
    side("");
  }
  function move(i, j) {
    const a = p.fields.slice();
    a.splice(j, 0, ...a.splice(i, 1));
    patch({ fields: a });
    select(p.fields[i].id);
  }
  function drop(e, i) {
    e.preventDefault();
    e.stopPropagation();
    let d = drag.current;
    if (!d) return;
    if (d.type) add(d.type, i);
    else move(d.i, i);
    drag.current = null;
  }
  function remove() {
    if (p.fields.length <= 1) return toast("Keep at least one field per page.");
    if (
      !confirm(
        "Remove " +
          f.label +
          " and its validation rules from the form, model and API?",
      )
    )
      return;
    patch({
      fields: p.fields.filter((x) => x !== f),
      rules: p.rules.filter((r) => r.field !== fid),
    });
    select("");
  }
  function deletePage() {
    if (
      bp.pages.some((x) =>
        x.fields.some((y) => y.type === "relation" && y.target === p.id),
      )
    )
      return toast("Remove relations to this page first.");
    if (confirm("Delete this page and its table?")) {
      let arr = bp.pages.filter((x) => x !== p);
      change({ pages: arr });
      go(arr[0]);
    }
  }
  function addPage() {
    let name = prompt("Page name", "Page " + (bp.pages.length + 1));
    if (!name?.trim()) return;
    let x = page(name, [field("Name")]);
    change({ pages: [...bp.pages, x] });
    go(x);
    side("");
  }
  async function library() {
    await queue.current;
    catalog(await api("list"));
    show("Projects");
  }
  async function run(preview) {
    try {
      if (preview) {
        await api("code", bp);
        show("Preview");
      } else {
        download(await api("export", bp), bp.name + ".zip");
        toast("Source ZIP generated");
      }
    } catch (e) {
      toast(e.message);
    }
  }
  const title = mode === "Design" ? "Canvas" : mode;
  const settings = (
    <>
      <div className="sect">
        <div className="row">
          <strong>{f ? "Field settings" : "Page settings"}</strong>
          {f ? (
            <Button icon={X} title="Page settings" onClick={() => select("")} />
          ) : (
            <Settings2 />
          )}
        </div>
      </div>
      {f ? (
        <>
          <div className="sect">
            <Input
              label="Label"
              value={f.label}
              set={(label) => setF({ label })}
            />
            <Input
              label="Field type"
              value={f.type}
              options={entries(types).map(([k, [l]]) => [k, l])}
              set={(type) =>
                setF({
                  type,
                  options: f.options.length
                    ? f.options
                    : ["Option 1", "Option 2"],
                  target:
                    type === "relation"
                      ? bp.pages.find((x) => x !== p)?.id || ""
                      : "",
                })
              }
            />
            {!["checkbox", "date"].includes(f.type) && (
              <Input
                label="Placeholder"
                value={f.placeholder}
                placeholder="Auto"
                set={(placeholder) => setF({ placeholder })}
              />
            )}
            {f.type === "select" && (
              <Input
                label="Options (comma separated)"
                value={f.options.join(",")}
                set={(v) =>
                  setF({ options: v.split(",").map((x) => x.trimStart()) })
                }
              />
            )}
            {f.type === "relation" && (
              <Input
                label="Related page"
                value={f.target}
                options={[
                  ["", "Select table"],
                  ...bp.pages
                    .filter((x) => x !== p)
                    .map((x) => [x.id, x.title]),
                ]}
                set={(target) => setF({ target })}
              />
            )}
            <label className="control">
              <span>Width</span>
              <div className="seg">
                {["Half", "Full"].map((s, i) => (
                  <button
                    className={!!i === f.full ? "on" : ""}
                    key={s}
                    onClick={() => setF({ full: !!i })}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </label>
          </div>
          <div className="sect">
            <strong>Validation</strong>
            <Switch
              label="Required"
              value={f.required}
              set={(required) => setF({ required })}
            />
            {f.type === "number" && (
              <Switch
                label="Whole numbers only"
                value={!!f.integer}
                set={(integer) => setF({ integer })}
              />
            )}
            <Switch
              label="Unique value"
              value={f.unique}
              set={(unique) => setF({ unique })}
            />
          </div>
          <div className="sect">
            <strong>Data binding</strong>
            <Input
              label="API field name"
              value={f.key}
              set={(key) => setF({ key })}
            />
            <div className="row">
              <button onClick={() => add(f.type, idx + 1, f)}>
                <Copy />
                Duplicate
              </button>
              <Button title="Delete field" icon={Trash2} onClick={remove} />
            </div>
          </div>
        </>
      ) : (
        <div className="sect">
          <Input
            label="Project name"
            value={bp.name}
            set={(name) => change({ name })}
          />
          <Input
            label="Page title"
            value={p.title}
            set={(title) => patch({ title })}
          />
          <Input
            label="Submit button"
            value={p.submit}
            set={(submit) => patch({ submit })}
          />
          <Input
            label="Banner title"
            value={bp.banner}
            set={(banner) => change({ banner })}
          />
          <Input
            label="Banner subtitle"
            value={bp.kicker}
            set={(kicker) => change({ kicker })}
          />
          {bp.pages.length > 1 && (
            <button onClick={deletePage}>
              <Trash2 />
              Delete page
            </button>
          )}
        </div>
      )}
      <div className="sect">
        <strong>Theme color</strong>
        <div className="row colors">
          {colors.map((color) => (
            <button
              title={color}
              key={color}
              style={{ background: color }}
              onClick={() => change({ color })}
            >
              {color === bp.color && <Check />}
            </button>
          ))}
        </div>
      </div>
    </>
  );
  const labels = ["Desktop", "Tablet", "Mobile"];
  return (
    <div className="editor" style={{ "--accent": bp.color }}>
      <header>
        <div className="bar">
          <div className="brand">
            <i>
              <Layers />
            </i>
            DevCanvas
          </div>
          <button className="project" onClick={library}>
            <span>{bp.name}</span>
            <ChevronDown />
          </button>
        </div>
        <div className="bar tabs">
          {entries(modes).map(([k, I]) => (
            <button
              key={k}
              className={mode === k ? "active" : ""}
              onClick={() => {
                tab(k);
                side("");
              }}
            >
              <I />
              {k}
            </button>
          ))}
        </div>
        <div className="bar">
          <button className="preview" onClick={() => run(true)}>
            <Play />
            Preview
          </button>
          <button className="primary" onClick={() => run(false)}>
            <Download />
            Export
          </button>
        </div>
      </header>
      <div className="space">
        <aside className={"left " + (panel === "left" ? "reveal" : "")}>
          <div className="sect">
            <div className="row">
              <strong>Pages</strong>
              <Button icon={Plus} title="Add page" onClick={addPage} />
            </div>
            {bp.pages.map((x) => (
              <button
                key={x.id}
                className={"pagelink " + (x === p ? "current" : "")}
                onClick={() => {
                  go(x);
                  select("");
                  side("");
                }}
              >
                <FileText />
                {x.title}
              </button>
            ))}
          </div>
          <div className="sect">
            <strong>Components</strong>
            <div className="palette">
              {entries(types).map(([key, [label, I]]) => (
                <button
                  key={key}
                  draggable
                  onDragStart={() => (drag.current = { type: key })}
                  onDragEnd={() => (drag.current = null)}
                  onClick={() => add(key)}
                >
                  <I />
                  {label}
                </button>
              ))}
            </div>
            <button className="import" onClick={() => show("Import fields")}>
              <FileUp />
              Import fields
            </button>
          </div>
          <div className="bottom">
            <button onClick={library}>
              <Folder />
              My projects
            </button>
            <div className="muted">
              <CloudCheck />
              {save}
              {save === "Saved" ? " locally" : ""}
            </div>
          </div>
        </aside>
        <main>
          <div className="tools row">
            <div className="bar">
              <button className="compact" onClick={() => side("left")}>
                <PanelLeft />
              </button>
              <Button
                title="Undo"
                icon={Undo2}
                disabled={!back.current.length}
                onClick={() => undo(false)}
              />
              <Button
                title="Redo"
                icon={Redo2}
                disabled={!forward.current.length}
                onClick={() => undo(true)}
              />
            </div>
            {mode === "Design" ? (
              <div className="seg devices">
                {[Monitor, Tablet, Smartphone].map((I, i) => (
                  <button
                    title={labels[i]}
                    key={i}
                    className={device === i ? "on" : ""}
                    onClick={() => size(i)}
                  >
                    <I />
                  </button>
                ))}
              </div>
            ) : (
              <strong>{title}</strong>
            )}
            <div className="bar">
              {mode === "Design" && (
                <>
                  <Button
                    icon={Minus}
                    title="Zoom out"
                    disabled={zoom <= 60}
                    onClick={() => scale(zoom - 10)}
                  />
                  <button onClick={() => scale(100)}>{zoom}%</button>
                  <Button
                    icon={Plus}
                    title="Zoom in"
                    disabled={zoom >= 140}
                    onClick={() => scale(zoom + 10)}
                  />
                </>
              )}
              <button className="compact" onClick={() => side("right")}>
                <PanelRight />
              </button>
            </div>
          </div>
          {mode === "Design" ? (
            <div className="stage" onClick={() => select("")}>
              <div
                className="frame"
                style={{ width: [694, 535, 352][device], zoom: zoom / 100 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="caption row">
                  <span>
                    <PanelTop />
                    {p.title}
                  </span>
                  <Button
                    title="Edit page"
                    icon={Settings2}
                    onClick={() => {
                      select("");
                      side("right");
                    }}
                  />
                </div>
                <div className="paper" onClick={() => select("")}>
                  {bp.banner && <Banner bp={bp} />}
                  <div className="pad">
                    <h2>{p.title}</h2>
                    <div
                      className="fields"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => drop(e, p.fields.length)}
                    >
                      {p.fields.map((x, i) => (
                        <div
                          className={
                            "piece " +
                            (x.full ? "full " : "") +
                            (x === f ? "picked" : "")
                          }
                          key={x.id}
                          draggable
                          onDragStart={() => (drag.current = { i })}
                          onDragEnd={() => (drag.current = null)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => drop(e, i)}
                          onClick={(e) => {
                            e.stopPropagation();
                            select(x.id);
                            side("right");
                          }}
                        >
                          <Field f={x} design bp={bp} />
                          {x === f && (
                            <div className="handle">
                              <GripVertical />
                            </div>
                          )}
                          {x === f && (
                            <div className="quick">
                              <Button
                                icon={ArrowUp}
                                title="Move up"
                                disabled={!i}
                                onClick={() => move(i, i - 1)}
                              />
                              <Button
                                icon={ArrowDown}
                                title="Move down"
                                disabled={i === p.fields.length - 1}
                                onClick={() => move(i, i + 1)}
                              />
                            </div>
                          )}
                        </div>
                      ))}
                      <button className="submit full">
                        {p.submit}
                        <ArrowRight />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="work">
              {mode === "Database" && (
                <>
                  <div className="row">
                    <h2>Database schema</h2>
                    <button onClick={addPage}>
                      <Plus />
                      New table
                    </button>
                  </div>
                  {bp.pages.map((x) => (
                    <section key={x.id}>
                      <div className="row">
                        <strong>
                          <Table2 /> {x.title}
                        </strong>
                        <button
                          onClick={() => {
                            go(x);
                            select("");
                            side("right");
                          }}
                        >
                          Edit table
                        </button>
                      </div>
                      <div className="scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Column</th>
                              <th>Type</th>
                              <th>Constraints</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>id</td>
                              <td>Integer</td>
                              <td>Primary key</td>
                            </tr>
                            {x.fields.map((y) => (
                              <tr
                                key={y.id}
                                onClick={() => {
                                  go(x);
                                  select(y.id);
                                  side("right");
                                }}
                              >
                                <td>{y.key}</td>
                                <td>
                                  {y.type === "relation"
                                    ? "FK → " +
                                      (bp.pages.find((z) => z.id === y.target)
                                        ?.title || "?")
                                    : y.type}
                                </td>
                                <td>
                                  {[
                                    y.required && "Required",
                                    y.unique && "Unique",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}{" "}
                                  <Pencil />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ))}
                </>
              )}
              {mode === "Rules" && <Rules p={p} patch={patch} />}
              {mode === "Code" && (
                <>
                  <div className="row">
                    <h2>Source inspector</h2>
                    <button
                      onClick={() =>
                        download(
                          new Blob([JSON.stringify(bp, null, 2)]),
                          "blueprint.json",
                        )
                      }
                    >
                      <Download />
                      JSON
                    </button>
                  </div>
                  <div className="seg">
                    {["Django models", "Blueprint", "REST API"].map((x) => (
                      <button
                        className={format === x ? "on" : ""}
                        key={x}
                        onClick={() => view(x)}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                  <pre>
                    {format === "Django models"
                      ? code
                      : format === "Blueprint"
                        ? JSON.stringify(bp, null, 2)
                        : bp.pages
                            .map(
                              (x) =>
                                x.title +
                                "\nGET / POST      /api/" +
                                x.id +
                                "/\nGET / PUT / DELETE  /api/" +
                                x.id +
                                "/<id>/\n\nPOST field names\n" +
                                x.fields
                                  .map((y) => y.key + "  →  " + y.type)
                                  .join("\n"),
                            )
                            .join("\n\n")}
                  </pre>
                </>
              )}
            </div>
          )}
        </main>
        <aside className={"right " + (panel === "right" ? "reveal" : "")}>
          {settings}
        </aside>
        {panel && <div className="shade" onClick={() => side("")} />}
      </div>
      {modal && (
        <div
          className="veil"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show("");
          }}
        >
          <div className={"dialog " + (modal === "Preview" ? "wide" : "")}>
            <div className="row top">
              <strong>
                {modal}
                {modal === "Preview" && " · Temporary records"}
              </strong>
              <Button title="Close" icon={X} onClick={() => show("")} />
            </div>
            {modal === "Preview" ? (
              <App bp={bp} start={p.id} preview />
            ) : modal === "Projects" ? (
              <div className="sect">
                <button
                  className="primary"
                  onClick={() => {
                    let n = prompt("Project name");
                    if (n?.trim()) open(fresh(n));
                  }}
                >
                  <Plus />
                  New project
                </button>
                {projects.map((b) => (
                  <button
                    className="pagelink"
                    key={b.id}
                    onClick={() => open(b)}
                  >
                    <Folder />
                    {b.name}
                    {b.id === bp.id && <Check />}
                  </button>
                ))}
                <button
                  onClick={() =>
                    open({ ...bp, id: uid(), name: bp.name + " copy" })
                  }
                >
                  <Copy />
                  Duplicate project
                </button>
              </div>
            ) : (
              <Importer
                done={(arr) => {
                  let x = page("Imported form", arr);
                  change({ pages: [...bp.pages, x] });
                  go(x);
                  tab("Design");
                  show("");
                  side("");
                }}
              />
            )}
          </div>
        </div>
      )}
      {notice && (
        <div className="toast" role="alert">
          {notice}
        </div>
      )}
    </div>
  );
}
function Rules({ p, patch }) {
  const edit = (i, obj) =>
    patch({ rules: p.rules.map((r, j) => (i === j ? { ...r, ...obj } : r)) });
  return (
    <>
      <div className="row">
        <h2>{p.title}</h2>
        <button
          onClick={() =>
            patch({
              rules: [
                ...p.rules,
                {
                  field: p.fields[0].id,
                  op: "=",
                  value: "",
                  message: "Invalid value",
                },
              ],
            })
          }
        >
          <Plus />
          Add rule
        </button>
      </div>
      <p>
        Reject a submission if any condition matches. Empty optional values skip
        these checks.
      </p>
      {p.rules.map((r, i) => (
        <section key={i}>
          <div className="row">
            <strong>
              <Workflow /> Reject when
            </strong>
            <Button
              title="Remove rule"
              icon={Trash2}
              onClick={() =>
                patch({ rules: p.rules.filter((_, j) => j !== i) })
              }
            />
          </div>
          <div className="conditions">
            <Input
              label="Field"
              value={r.field}
              set={(field) => edit(i, { field })}
              options={p.fields.map((f) => [f.id, f.label])}
            />
            <Input
              label="Operator"
              value={r.op}
              set={(op) => edit(i, { op })}
              options={["=", "!=", "<", ">"].map((x) => [x, x])}
            />
            <Input
              label="Value"
              value={r.value}
              set={(value) => edit(i, { value })}
            />
          </div>
          <Input
            label="Error message"
            value={r.message}
            set={(message) => edit(i, { message })}
          />
        </section>
      ))}
    </>
  );
}
function Importer({ done }) {
  const [error, fail] = state(""),
    [arr, review] = state([]),
    [busy, wait] = state(false);
  async function analyze(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      let { fields } = await api("import", new FormData(e.target));
      let used = new Set(["id", "pk", "objects", "save", "delete"]);
      review(
        fields.map((x) => {
          let a = { ...field(x.label, x.type), ...x };
          let k = a.key;
          if (!/^[a-z]/.test(k)) k = "field_" + k;
          let n = 1;
          a.key = k;
          while (used.has(a.key)) a.key = k + "_" + ++n;
          used.add(a.key);
          return a;
        }),
      );
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="sect" onSubmit={analyze}>
      <label className="control">
        <span>Describe a form using comma-separated fields</span>
        <textarea
          name="text"
          rows={3}
          placeholder="Student form with full name, email unique, age, address optional"
        />
      </label>
      <label className="control">
        <span>Or choose CSV, XLSX, TXT, PDF or a form screenshot</span>
        <input
          type="file"
          name="file"
          accept=".csv,.xlsx,.pdf,.txt,.png,.jpg,.jpeg,.webp"
        />
      </label>
      <p>
        Imports field suggestions only. Use English labels, one per line for
        OCR. Images require Tesseract on PATH.
      </p>
      <label className="bar">
        <input type="checkbox" name="ai" />
        Use local Ollama for text requirements
      </label>
      <button disabled={busy}>{busy ? "Reading…" : "Analyze input"}</button>
      {error && <p role="alert">{error}</p>}
      {arr.length > 0 && (
        <>
          <div>
            {arr.map((f, i) => (
              <div className="row" key={f.id}>
                {f.label}
                <span>
                  {f.type}{" "}
                  <Button
                    type="button"
                    title="Remove"
                    icon={X}
                    onClick={() => review(arr.filter((_, j) => i !== j))}
                  />
                </span>
              </div>
            ))}
          </div>
          <button type="button" className="primary" onClick={() => done(arr)}>
            Create page with {arr.length} fields
          </button>
        </>
      )}
    </form>
  );
}
createRoot(document.getElementById("root")).render(<Studio />);

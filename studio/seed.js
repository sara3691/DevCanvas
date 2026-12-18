export const uid = () => "x" + Math.random().toString(36).slice(2, 11);
export const keyOf = (l) =>
  l
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32) || "field";
export function field(label, type = "text", placeholder = "", options = []) {
  return {
    id: uid(),
    label,
    key: keyOf(label),
    type,
    required: true,
    unique: false,
    full: false,
    placeholder,
    options,
    target: "",
  };
}
export const page = (title, fields) => ({
  title,
  id: uid(),
  fields,
  rules: [],
  submit: "Save record",
});
export function fresh(name, demo = false) {
  let a = page(
    demo ? "Event registration" : "New entry",
    demo
      ? [
          field("Full name", "text", "Enter your name"),
          {
            ...field("Email address", "email", "you@example.com"),
            unique: true,
          },
          field("College", "text", "College name"),
          field("Department", "select", "Select department", [
            "MCA",
            "BCA",
            "Computer Science",
            "Other",
          ]),
          field("Event", "select", "Choose an event", [
            "Paper presentation",
            "Code sprint",
            "Quiz",
          ]),
          { ...field("Team size", "number", "1 to 4"), integer: true },
        ]
      : [field("Name")],
  );
  if (demo) {
    a.submit = "Register now";
    a.rules = ["<", ">"].map((op, i) => ({
      field: a.fields[5].id,
      op,
      value: i ? "4" : "1",
      message: "Team size must be between 1 and 4.",
    }));
  }
  return {
    id: uid(),
    name,
    color: "#6246ed",
    banner: demo ? "VIBE 2027" : name,
    kicker: demo ? "Periyar University • Tech symposium" : "",
    pages: demo
      ? [
          a,
          page("Feedback", [
            field("Email", "email"),
            { ...field("Comments", "textarea"), full: true },
          ]),
        ]
      : [a],
  };
}

import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
fetch("/assets/blueprint.json")
  .then((r) => r.json())
  .then((bp) => {
    document.title = bp.name;
    createRoot(document.getElementById("root")).render(<App bp={bp} />);
  });

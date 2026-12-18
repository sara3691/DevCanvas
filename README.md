# DevCanvas | Visual full-stack app builder

Local, single-user MCA project. Design a data-entry app, test a draft, then download a standalone React + Django project with a database, API and browser UI. Everything runs on localhost. No Node install, AI key, cloud server or GPU is needed for normal use.

## Windows quick start
1. Install Python 3.11 or 3.12 with the Python command on PATH. Extract the entire ZIP to a writable folder.
2. Double-click Start.bat in the DevCanvas directory. The first run downloads Python dependencies. Keep the console open.
3. Open http://127.0.0.1:8000/ in Chrome or Edge. Ctrl+C stops the server.

Manual commands inside DevCanvas (also work on Linux/macOS with python3):

    python -m venv .venv
    .venv\Scripts\activate
    python -m pip install -r requirements.txt
    python run.py

In PowerShell use .\.venv\Scripts\Activate.ps1, or call .\.venv\Scripts\python.exe directly. On Linux/macOS use source .venv/bin/activate. Change the port with python run.py 8001.

## A three-minute demo
- Open the Vibe Symposium sample. Click a field to change properties, or click a banner or the canvas settings button to edit the project, page, theme or submit label. Drag components onto the canvas. Reorder with the field arrows.
- In Rules, see team size limits. Open Preview and try a team of 5, then 3. Reuse an email to trigger uniqueness validation. Preview is a temporary in-memory simulation. Closing it clears those records.
- Import fields → choose examples/Students.csv → Analyze input → review → Create page. Rename it Students. Database shows the corresponding table. Each page is one table. Add a Relation field on another page and select Students. Save a student first to see the reference in the dropdown.
- Code shows the Django models, current blueprint and API paths. Export downloads a complete independent ZIP. Extract into a **new directory**. Run that folder's Start.bat or install its requirements and run python run.py. Visit http://127.0.0.1:8100/ . Submit a record, reload and open Records. Edit and delete are available there.
- My projects lets you open, duplicate or start a new project. Changes auto-save to studio.db. Duplicate before large changes. Undo/redo retain 60 edits in this session. Generated records reside separately in records.sqlite3. Back up these files with the servers stopped.

## Import modes
CSV UTF-8 and XLSX use the header row and a sample of rows to suggest types. No records or formulas are imported. Use text such as "Student form with name, unique email, age, address optional". TXT and text PDFs (first four pages) use the same heuristic. Image imports require the Tesseract executable on PATH, English language data and clear one-label-per-line screenshots. Upload your own materials only. This detects labels, not positions or styling. Max upload 6 MB. Review field names, types and rules manually.
Optional local AI: run your own local Ollama server at 127.0.0.1:11434 and set DEVCANVAS_MODEL to an already available model name before launching DevCanvas. Check the local AI box for typed requirements. Only that text is sent to the local service. The default parser works without it.
Use simple API keys (lowercase letters, digits, underscores, start with a letter). If export reports a conflict, rename the field under Data binding. Rules are single-field rejection conditions; use numeric comparisons for numbers, true or false for checkboxes, and IDs for relations. Text comparisons are case-sensitive. Empty optional values skip rules.

## Technical walkthrough
- studio/main.jsx owns the visual editor and blueprint updates. studio/seed.js provides constructors and the sample. Changes propagate to fields, constraints and API bindings through stable IDs.
- studio/imports.py normalizes input suggestions. studio/engine.py checks identifiers and types, emits Django model code with safely quoted literals and builds a ZIP in memory.
- run.py configures Django. In editor mode it registers studio endpoints. The exported app contains generated/models.py instead. It uses real Django tables, protected foreign keys and a JSON CRUD API. Each app includes a human-readable blueprint and runtime React renderer. This is template-based generation, not arbitrary user code execution.
- runtime/App.jsx is shared by preview and export. React source and prebuilt JavaScript are included. To edit JSX, install Node.js and run npm ci then npm run build in this directory. Refresh after rebuilding. Runtime and editor CSS are separate. The standalone export has its own package.json.
- Run python test_project.py from the project directory for import, code generation, invalid identifier, validation and isolated CRUD tests. examples/vibe.json is an example compiler input.
- Local prototype for trusted users and sample data only. No accounts, cloud hosting, automatic migrations of existing tables or general-purpose workflow compiler. Use a fresh database when re-exporting. PostgreSQL configuration is described in runtime/README.md. Never point it at a live database. Add authentication, permissions, sandboxing, backups and production deployment controls before shared use.

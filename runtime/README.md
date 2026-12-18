# Local CRUD application
Use Python 3.11+ and a fresh directory. On Windows double-click Start.bat. Otherwise run
`python -m pip install -r requirements.txt` then `python run.py`. Open http://127.0.0.1:8100 .
The compiled React UI is included. To change the React source run npm install and npm run build.
Django creates tables on first boot. Use a NEW database for a changed blueprint; existing tables are not migrated.
Optional PostgreSQL: install psycopg[binary] and set PGDATABASE, PGHOST, PGUSER, PGPASSWORD, PGPORT before launch. Use a fresh empty database.
Local single-user development server only. No account or access management. Do not expose publicly. See API.md.

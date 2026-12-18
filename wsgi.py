"""WSGI entrypoint for Vercel deployment."""

import run  # noqa: F401 - configures Django settings and URLconf
from django.core.wsgi import get_wsgi_application

application = get_wsgi_application()

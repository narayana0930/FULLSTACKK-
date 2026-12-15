"""
WSGI config for config project.

It exposes the WSGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/5.2/howto/deployment/wsgi/
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

application = get_wsgi_application()

# Ensure ephemeral SQLite tables exist on serverless cold starts when no external DB is configured.
if os.getenv('VERCEL') and not os.getenv('DATABASE_URL'):
    from django.core.management import call_command
    from django.db import connection

    if 'routing_routeanalysishistory' not in connection.introspection.table_names():
        call_command('migrate', '--noinput', verbosity=0)

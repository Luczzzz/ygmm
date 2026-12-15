"""Isolated real Python contract backend; no response stubs or database fixtures."""
import os
from pathlib import Path
import sys
import tempfile
from http.server import ThreadingHTTPServer
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
with tempfile.TemporaryDirectory(prefix='ygmm-h5-test-') as state:
    os.environ['YGMM_DB'] = str(Path(state) / 'demo.sqlite3')
    import server
    server.initialize()
    server.initialize_task_accounts()
    ThreadingHTTPServer(('127.0.0.1', 18791), server.Handler).serve_forever()

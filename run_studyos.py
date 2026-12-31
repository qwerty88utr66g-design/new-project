from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import socket

ROOT = Path(__file__).resolve().parent
HOST = '127.0.0.1'
START_PORT = 8000
END_PORT = 8010

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print('[StudyOS]', fmt % args)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

server = None
last_error = None
for port in range(START_PORT, END_PORT + 1):
    try:
        server = ThreadingHTTPServer((HOST, port), QuietHandler)
        break
    except OSError as exc:
        last_error = exc

if server is None:
    raise SystemExit(f'8000–8010 portlar band. Xato: {last_error}')

url = f'http://127.0.0.1:{server.server_port}/index.html'
print('StudyOS Student Learning Planner v1.2.1')
print(f'Open this URL in your browser: {url}')
print('Keep this terminal open while using StudyOS. Press Ctrl+C to stop.')
try:
    server.serve_forever()
except KeyboardInterrupt:
    print('\nStudyOS server stopped.')
finally:
    server.server_close()

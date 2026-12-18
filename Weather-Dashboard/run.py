"""Start the local dashboard and its hourly updater."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from sources import ROOT
from update import loop, run

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 8000),
                                 partial(SimpleHTTPRequestHandler, directory=str(ROOT/'web')))
    cold = not (ROOT / 'web/data/index.json').is_file()
    if cold:
        print('Fetching all locations. This can take a minute.', flush=True)
        run()
    print('Dashboard available at http://127.0.0.1:8000/', flush=True)
    worker = Thread(target=loop, args=(3600 if cold else 0,), daemon=True)
    worker.start()
    server.serve_forever()

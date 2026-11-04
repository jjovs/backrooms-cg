"""Servidor local para rodar o projeto (módulos ES não funcionam abrindo o .html direto).
Uso:  python servidor.py   →  abre http://localhost:8000 no navegador
"""
import http.server
import os
import socketserver
import threading
import webbrowser

PORT = 8000
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    # No Windows o Python às vezes serve .js como text/plain, o que quebra os módulos ES
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', PORT), Handler) as httpd:
    url = f'http://localhost:{PORT}/index.html'
    print(f'Servidor rodando em {url}  (Ctrl+C para parar)')
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nServidor encerrado.')

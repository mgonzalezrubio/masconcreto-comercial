"""Servidor local de la app que le pide al navegador NO guardar caché.

Con `python -m http.server` el navegador guarda en caché el JavaScript, el CSS y las
imágenes, y a veces sigue mostrando una versión vieja después de un cambio.
Este servidor envía `Cache-Control: no-store` para que siempre se vea lo último.

Uso (desde la carpeta del proyecto):
    python scripts/servidor.py           → http://localhost:5500
    python scripts/servidor.py 5600      → otro puerto
"""
import functools
import http.server
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / 'app'
PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 5500


class SinCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, formato, *args):   # consola más limpia: solo errores
        if args and str(args[1]).startswith(('4', '5')):
            super().log_message(formato, *args)


if __name__ == '__main__':
    manejador = functools.partial(SinCache, directory=str(APP))
    with http.server.ThreadingHTTPServer(('', PUERTO), manejador) as servidor:
        print(f'Más Concreto Comercial en http://localhost:{PUERTO}  (Ctrl+C para detener)')
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            print('\nServidor detenido.')

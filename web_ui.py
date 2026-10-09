#!/usr/bin/env python3
"""
Web GUI static server for the 12-key + 3-knob USB Macro Pad.

Serves the standalone WebHID studio from the web/ directory locally
and launches the browser in app mode.
"""

import mimetypes
import os
import subprocess
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote, urlparse

PORT = 8840
WEB_DIR = os.path.join(os.path.dirname(__file__), "web")

# Safe MIME types mapping
MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".webmanifest": "application/manifest+json",
    ".txt": "text/plain; charset=utf-8",
}


class StudioHTTPHandler(BaseHTTPRequestHandler):
    """Secure static-only file server with directory traversal protection."""

    def log_message(self, format, *args):
        # Suppress routine request logging to keep console clean
        pass

    def do_GET(self):
        parsed = urlparse(self.path)
        req_path = unquote(parsed.path).lstrip("/")
        if not req_path or req_path.endswith("/"):
            req_path += "index.html"

        # Resolve target and ensure it remains strictly within web/
        base_dir = os.path.realpath(WEB_DIR)
        target_path = os.path.realpath(os.path.join(base_dir, req_path))

        try:
            is_safe = os.path.commonpath([target_path, base_dir]) == base_dir
        except ValueError:
            # Different drives on Windows (e.g. C: vs D:)
            is_safe = False

        if not is_safe or not os.path.isfile(target_path):
            self.send_error(404, "Not Found")
            return

        ext = os.path.splitext(target_path)[1].lower()
        content_type = MIME_TYPES.get(ext) or mimetypes.guess_type(target_path)[0] or "application/octet-stream"

        try:
            with open(target_path, "rb") as f:
                body = f.read()

            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(body)
        except OSError:
            self.send_error(500, "Internal Server Error")

    def do_POST(self):
        self.send_error(405, "Method Not Allowed")

    def do_PUT(self):
        self.send_error(405, "Method Not Allowed")

    def do_DELETE(self):
        self.send_error(405, "Method Not Allowed")


def launch_browser_app(url: str):
    """
    Launch Edge or Chrome in standalone borderless desktop app mode if on Windows,
    otherwise open default browser.
    """
    if sys.platform == "win32":
        edge_paths = [
            os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
            os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
        ]
        for ep in edge_paths:
            if os.path.exists(ep):
                try:
                    subprocess.Popen([ep, f"--app={url}"])
                    return
                except Exception:
                    pass

    webbrowser.open(url)


def start_server(port=PORT, config_path=None):
    server = HTTPServer(("127.0.0.1", port), StudioHTTPHandler)
    url = f"http://127.0.0.1:{port}"
    print(f"\n  Starting MacroPad Studio UI at {url}")
    print("  Press Ctrl+C in this terminal to stop the server.\n")

    threading.Timer(0.6, lambda: launch_browser_app(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopping UI server...")
        server.server_close()


if __name__ == "__main__":
    start_server()

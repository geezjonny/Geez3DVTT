"""Game night (used by game-night.cmd): serves ONLY the pictures/ folder to the players through a Cloudflare tunnel,
then opens the GM page, OBS and Discord. The table itself stays on GitHub Pages and Firebase."""
import hashlib, hmac, json, os, re, secrets, shutil, subprocess, sys, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlsplit

SITE = "https://geezjonny.github.io/Geez3DVTT/"
FOLDER = Path(__file__).resolve().parent / "pictures"
PORT = 8010
MAX_BYTES = 20 * 1024 * 1024
NAME = re.compile(r"\w[\w .-]{0,80}\.(png|jpe?g|webp|gif)", re.I)   # no slashes, no dot-files: nothing outside the folder
TUNNEL = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")


def kind_of(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n"): return "png"
    if data.startswith(b"\xff\xd8\xff"): return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP": return "webp"
    if data[:6] in (b"GIF87a", b"GIF89a"): return "gif"
    return None


def handler(folder, key):
    class Pictures(BaseHTTPRequestHandler):
        def reply(self, status, body=b"", kind="text/plain", cache="no-store"):
            self.send_response(status)
            for name, value in (("Content-Type", kind), ("Content-Length", str(len(body))), ("Cache-Control", cache),
                                ("X-Content-Type-Options", "nosniff"), ("Access-Control-Allow-Origin", "*"),
                                ("Access-Control-Allow-Headers", "X-Key, Content-Type"), ("Access-Control-Allow-Private-Network", "true")):
                self.send_header(name, value)
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self):
            self.reply(204)

        def do_GET(self):
            name = unquote(urlsplit(self.path).path[1:])
            file = folder / name
            if not NAME.fullmatch(name) or not file.is_file(): return self.reply(404)
            ext = name.rsplit(".", 1)[1].lower()
            self.reply(200, file.read_bytes(), "image/" + ("jpeg" if ext == "jpg" else ext), "public, max-age=86400")

        def do_POST(self):
            url = urlsplit(self.path)
            length = int(self.headers.get("Content-Length") or 0) if (self.headers.get("Content-Length") or "0").isdigit() else 0
            if url.path != "/upload": return self.reply(404)
            if not hmac.compare_digest((self.headers.get("X-Key") or "").encode(), key.encode()): return self.reply(403, b"wrong key")
            if not 0 < length <= MAX_BYTES: return self.reply(413, b"too big or empty")
            data = self.rfile.read(length)
            ext = kind_of(data)
            if not ext: return self.reply(415, b"not a picture")
            stem = re.sub(r"[^\w -]+", "", parse_qs(url.query).get("name", [""])[0]).strip(" -")[:40] or "picture"
            name = f"{stem}-{hashlib.sha256(data).hexdigest()[:8]}.{ext}"   # the same picture is stored once
            (folder / name).write_bytes(data)
            self.reply(200, json.dumps({"name": name}).encode(), "application/json")

        def log_message(self, *args):
            pass

    return Pictures


def tunnel():
    """-> (process, public address), or (None, None) without cloudflared."""
    exe = shutil.which("cloudflared") or next((p for p in (os.path.expandvars(r"%ProgramFiles(x86)%\cloudflared\cloudflared.exe"),
                                                           os.path.expandvars(r"%ProgramFiles%\cloudflared\cloudflared.exe")) if os.path.isfile(p)), None)
    if not exe: return None, None
    run = subprocess.Popen([exe, "tunnel", "--url", f"http://127.0.0.1:{PORT}"], stderr=subprocess.PIPE, stdout=subprocess.DEVNULL, text=True, errors="replace")
    found, address = threading.Event(), []

    def read():   # keeps reading for as long as it runs, or its pipe fills up and stalls it
        for line in run.stderr:
            match = TUNNEL.search(line)
            if match and not address: address.append(match.group()); found.set()
        found.set()

    threading.Thread(target=read, daemon=True).start()
    found.wait(40)
    return (run, address[0]) if address else (run, None)


def open_apps():
    obs = os.path.expandvars(r"%ProgramFiles%\obs-studio\bin\64bit\obs64.exe")
    if os.path.isfile(obs) and "obs64.exe" not in subprocess.run(["tasklist"], capture_output=True, text=True, errors="replace").stdout:
        subprocess.Popen([obs], cwd=os.path.dirname(obs))
    discord = os.path.expandvars(r"%LOCALAPPDATA%\Discord\Update.exe")
    if os.path.isfile(discord): subprocess.Popen([discord, "--processStart", "Discord.exe"])
    else: webbrowser.open("https://discord.com/app")


def main():
    FOLDER.mkdir(exist_ok=True)
    keyfile = FOLDER / ".key"
    if not keyfile.exists(): keyfile.write_text(secrets.token_urlsafe(24))
    key = keyfile.read_text().strip()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), handler(FOLDER, key))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print("Starting the tunnel...")
    run, address = tunnel()
    try:
        if address:
            print(f"Pictures are shared from {FOLDER}")
        else:
            address = f"http://127.0.0.1:{PORT}"
            print("NO TUNNEL: only this PC will see the pictures. Install it with:\n  winget install --id Cloudflare.cloudflared\nthen start this again.")
        webbrowser.open(f"{SITE}gm.html#pictures={quote(address, safe='')}&key={key}")
        if "--no-apps" not in sys.argv: open_apps()
        print(f"\nPlayers:   {SITE}index.html\nCompanion: {SITE}sheets/companion.html\n\nKeep this window open while you play. Ctrl+C stops sharing.")
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        if run: run.terminate()
        server.shutdown()


if __name__ == "__main__":
    main()

import json, sys, tempfile, threading, unittest, urllib.error, urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from picserver import handler

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


class PictureServer(unittest.TestCase):
    def test_only_pictures_in_the_folder_and_only_the_gm_adds_them(self):
        with tempfile.TemporaryDirectory() as top:
            folder = Path(top) / "pictures"
            folder.mkdir()
            (folder / ".key").write_text("secret")
            (Path(top) / "outside.png").write_bytes(PNG)
            server = ThreadingHTTPServer(("127.0.0.1", 0), handler(folder, "secret"))
            threading.Thread(target=server.serve_forever, daemon=True).start()
            base = f"http://127.0.0.1:{server.server_port}"

            def ask(path, data=None, key=None):
                try:
                    with urllib.request.urlopen(urllib.request.Request(base + path, data=data, headers={"X-Key": key} if key else {})) as r:
                        return r.status, r.read(), r.headers
                except urllib.error.HTTPError as e:
                    return e.code, b"", e.headers

            try:
                with urllib.request.urlopen(urllib.request.Request(base + "/upload", method="OPTIONS")) as r:   # a browser asks first
                    self.assertTrue({"X-Key", "Content-Type"} <= set(r.headers["Access-Control-Allow-Headers"].split(", ")))
                self.assertEqual(ask("/upload?name=a", PNG)[0], 403)
                self.assertEqual(ask("/upload?name=a", PNG, "wrong")[0], 403)
                self.assertEqual(ask("/upload?name=a", b"<script>", "secret")[0], 415)
                status, body, _ = ask("/upload?name=..%2F..%2Fsloop%2012x30", PNG, "secret")
                name = json.loads(body)["name"]
                self.assertTrue(status == 200 and name.startswith("sloop 12x30-") and (folder / name).is_file())
                status, body, headers = ask("/" + name.replace(" ", "%20"))
                self.assertEqual((status, body, headers["Access-Control-Allow-Origin"]), (200, PNG, "*"))
                for path in ("/", "/.key", "/..%2Foutside.png", "/..%5Coutside.png", "/../outside.png"):
                    self.assertEqual(ask(path)[0], 404, path)
            finally:
                server.shutdown()
                server.server_close()


if __name__ == "__main__":
    unittest.main()

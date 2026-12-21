"""python -m unittest test_video_link_server (needs the helper's packages: yt-dlp, fastapi, uvicorn).

Skipped where they aren't installed (CI installs none of them).
"""
import http.server
import os
import tempfile
import threading
import unittest
from unittest import mock

try:
    import fastapi  # noqa: F401
    import yt_dlp  # noqa: F401
    HAVE_DEPS = True
except ImportError:
    HAVE_DEPS = False

import net_guard

CHUNK = b"\0" * 64 * 1024


class Endless(http.server.BaseHTTPRequestHandler):
    """A 100 MB video file sent without a length (chunked), much bigger than the limit under test."""
    protocol_version = "HTTP/1.1"
    sent = 0

    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        try:
            for _ in range(1600):  # 100 MB
                self.wfile.write(b"%x\r\n%s\r\n" % (len(CHUNK), CHUNK))
                self.wfile.flush()
                Endless.sent += len(CHUNK)
            self.wfile.write(b"0\r\n\r\n")
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, *args):
        pass


@unittest.skipUnless(HAVE_DEPS, "yt-dlp and fastapi aren't installed")
class SizeLimit(unittest.TestCase):
    def setUp(self):
        Endless.sent = 0
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Endless)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def test_stops_a_download_of_unknown_size_at_the_limit(self):
        import video_link_server as v  # noqa: PLC0415
        from fastapi import HTTPException  # noqa: PLC0415

        url = f"http://127.0.0.1:{self.server.server_port}/clip.mp4"
        before = set(os.listdir(tempfile.gettempdir()))
        # The local server stands in for a public site; 1 MB stands in for 200 MB.
        public = lambda ip: ip.startswith("127.")  # noqa: E731
        with mock.patch.object(net_guard, "is_public", public), mock.patch.object(v, "is_public", public), \
                mock.patch.object(v, "MAX_BYTES", 1024 * 1024):
            with self.assertRaises(HTTPException) as caught:
                v.fetch_video(v.LinkIn(url=url))
        self.assertEqual(caught.exception.status_code, 413)
        self.assertEqual(caught.exception.detail["code"], "too-big")
        # Stopped soon after the limit, not after the whole 100 MB (a few MB more sit in the sockets'
        # buffers on the way).
        self.assertLess(Endless.sent, 30 * 1024 * 1024)
        # Its work folder is gone, not left holding the partial file.
        left = [d for d in set(os.listdir(tempfile.gettempdir())) - before if d.startswith("video-link-")]
        self.assertEqual(left, [])

    def test_the_hook_counts_every_file_of_a_download(self):
        import video_link_server as v  # noqa: PLC0415

        hook = v.size_guard(100)
        hook({"status": "downloading", "filename": "video.f1.mp4", "downloaded_bytes": 60})
        hook({"status": "downloading", "filename": "video.f1.mp4", "downloaded_bytes": 70})
        with self.assertRaises(v.TooBig):
            # The sound, downloaded after the picture: together over 100.
            hook({"status": "downloading", "filename": "video.f2.m4a", "downloaded_bytes": 40})


if __name__ == "__main__":
    unittest.main()

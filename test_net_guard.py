"""python -m unittest test_net_guard (CI runs it)."""
import http.server
import threading
import unittest
import urllib.error
import urllib.request
from unittest import mock

import net_guard
from net_guard import allowed_hosts, is_public, public_network_only


class IsPublic(unittest.TestCase):
    def test_public(self):
        for ip in ("1.1.1.1", "2606:4700:4700::1111", "::ffff:1.1.1.1", "64:ff9b::101:101"):
            self.assertTrue(is_public(ip), ip)

    def test_not_public(self):
        for ip in ("127.0.0.1", "0.0.0.0", "10.0.0.1", "192.168.1.1", "172.16.0.1", "169.254.169.254", "100.64.0.1",
                   "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1%eth0", "fc00::1", "::ffff:127.0.0.1",
                   "64:ff9b::7f00:1", "2002:7f00:1::", "localhost", ""):
            self.assertFalse(is_public(ip), ip)


class Server(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", f"http://127.0.0.2:{self.server.server_port}/secret")
            self.end_headers()
        else:
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"secret" if self.path == "/secret" else b"hello")

    def log_message(self, *args):
        pass


class PublicNetworkOnly(unittest.TestCase):
    def setUp(self):
        self.server = http.server.ThreadingHTTPServer(("0.0.0.0", 0), Server)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def get(self, path):
        with urllib.request.urlopen(self.base + path, timeout=10) as r:
            return r.read()

    def test_refuses_a_local_address(self):
        with public_network_only(), self.assertRaisesRegex(urllib.error.URLError, net_guard.REFUSED):
            self.get("/")

    def test_refuses_a_redirect_to_one(self):
        # 127.0.0.1 stands in for the public site, 127.0.0.2 for the local one it redirects to.
        with mock.patch.object(net_guard, "is_public", lambda ip: ip == "127.0.0.1"), public_network_only():
            self.assertEqual(self.get("/"), b"hello")
            with self.assertRaisesRegex(urllib.error.URLError, net_guard.REFUSED):
                self.get("/redirect")

    def test_leaves_everything_else_alone(self):
        self.assertEqual(self.get("/redirect"), b"secret")
        with public_network_only():
            got = []
            t = threading.Thread(target=lambda: got.append(self.get("/")))
            t.start()
            t.join()
        self.assertEqual(got, [b"hello"])
        self.assertEqual(self.get("/"), b"hello")


class AllowedHosts(unittest.TestCase):
    def test_this_computer_only(self):
        with mock.patch.dict("os.environ", {}, clear=True):
            self.assertEqual(allowed_hosts("HELPER_HOSTS"), ["127.0.0.1", "localhost"])

    def test_more_names_from_the_environment(self):
        with mock.patch.dict("os.environ", {"HELPER_HOSTS": " *.modal.run, ,box.local "}):
            self.assertEqual(allowed_hosts("HELPER_HOSTS"), ["127.0.0.1", "localhost", "*.modal.run", "box.local"])


if __name__ == "__main__":
    unittest.main()

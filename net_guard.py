"""Keeps the local helpers (face_swap_server.py, video_link_server.py) out of this computer's network.

They open links other people made, and checking a link before opening it isn't enough: a public page
can redirect to a local one, and a name can change its address after the check. So inside
public_network_only() every connection Python makes on that thread is checked as it is made. Another
program (FFmpeg, rtmpdump...) makes its own connections, which Python can't see: one started inside
the block may not be given a network link at all.
"""
import contextlib
import ipaddress
import os
import re
import sys
import threading

REFUSED = "Not a public internet address"
REFUSED_PROGRAM = "Another program can't be given a network link"
NAT64 = ipaddress.ip_network("64:ff9b::/96")
# IPv4 addresses written as IPv6 ones: IPv4-compatible (::a.b.c.d) and IPv4-translated (::ffff:0:a.b.c.d).
IPV4_COMPATIBLE = ipaddress.ip_network("::/96")
IPV4_TRANSLATED = ipaddress.ip_network("::ffff:0:0:0/96")
# Anything with a scheme (http://, rtmp://, tcp://...): a program would open it itself.
LINK = re.compile(r"[a-z][a-z0-9+.-]*://", re.IGNORECASE)

_thread = threading.local()
_hooked = False
_lock = threading.Lock()


def is_public(address: str) -> bool:
    """Whether an IP address is on the public internet (not this computer, the home network or the like)."""
    try:
        ip = ipaddress.ip_address(address.split("%")[0])
    except ValueError:
        return False
    if ip.version == 6:
        # An IPv4 address written as an IPv6 one counts as the IPv4 one.
        inner = ip.ipv4_mapped or ip.sixtofour
        if ip in NAT64 or ip in IPV4_COMPATIBLE or ip in IPV4_TRANSLATED:
            inner = ipaddress.ip_address(int(ip) & 0xFFFFFFFF)
        if inner is not None:
            ip = inner
    return ip.is_global and not ip.is_multicast


def _gives_a_link(args) -> bool:
    """Whether a program's command line names a network link (its executable and arguments)."""
    executable, argv = args[0], args[1]
    if isinstance(argv, (str, bytes, os.PathLike)):
        argv = [argv]
    words = [executable, *(argv or [])]
    return any(LINK.search(os.fsdecode(w) if isinstance(w, (bytes, os.PathLike)) else str(w)) for w in words if w is not None)


def _check(event, args):
    if not getattr(_thread, "depth", 0):
        return
    if event in ("subprocess.Popen", "os.system", "os.posix_spawn", "os.exec", "os.spawn"):
        if event == "os.system":
            words = (None, [args[0]])
        elif event == "os.spawn":
            words = (args[1], args[2])
        else:
            words = (args[0], args[1])
        if _gives_a_link(words):
            raise PermissionError(REFUSED_PROGRAM)
        return
    if event != "socket.connect":
        return
    address = args[1]
    host = address[0] if isinstance(address, tuple) else ""
    if not is_public(str(host)):
        raise PermissionError(f"{REFUSED}: {host}")


def allowed_hosts(env_name: str) -> list:
    """The names a helper answers to (its Host header): this computer only, unless `env_name` lists others.

    A page on any site can point a name of its own at 127.0.0.1 (DNS rebinding) and then call the helper
    as if it were that site, past CORS; its requests still carry that name, so they're refused.
    """
    extra = [h.strip() for h in os.environ.get(env_name, "").split(",") if h.strip()]
    return ["127.0.0.1", "localhost", *extra]


@contextlib.contextmanager
def public_network_only():
    """Connections made on this thread inside the block may only go to public addresses."""
    global _hooked
    with _lock:
        if not _hooked:
            # An audit hook sees every socket connection, whichever library makes it.
            sys.addaudithook(_check)
            _hooked = True
    _thread.depth = getattr(_thread, "depth", 0) + 1
    try:
        yield
    finally:
        _thread.depth -= 1

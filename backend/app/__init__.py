import os
import socket
import sys

# These fixes are only for your Windows laptop, not for the server
if sys.platform == "win32":
    os.environ["HF_HUB_OFFLINE"] = "1"
    _original_getaddrinfo = socket.getaddrinfo

    def _ipv4_only(host, port, family=0, type=0, proto=0, flags=0):
        return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)

    socket.getaddrinfo = _ipv4_only
import os
import socket

# Do not check online for the already downloaded model
os.environ["HF_HUB_OFFLINE"] = "1"

# Use IPv4 only
_original_getaddrinfo = socket.getaddrinfo


def _ipv4_only(host, port, family=0, type=0, proto=0, flags=0):
    return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)


socket.getaddrinfo = _ipv4_only
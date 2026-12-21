"""Starts the service on one dual-stack socket: IPv6 and IPv4 on the same port, whatever the host's
net.ipv6.bindv6only says. Railway's private network reaches the service over IPv6 and its health check may use
IPv4; a plain "::" or "0.0.0.0" bind serves only one of them on some hosts."""
import os
import socket

import uvicorn

port = int(os.environ.get("PORT", "8080"))
try:
    sock = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
    sock.bind(("::", port))
    where = f"[::]:{port} (IPv6 and IPv4)"
except OSError:  # a host without IPv6
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("0.0.0.0", port))
    where = f"0.0.0.0:{port} (IPv4 only: no IPv6 on this host)"
sock.listen(2048)
sock.set_inheritable(True)
config = uvicorn.Config("app:app", workers=1, timeout_keep_alive=30, log_level="info")
print(f"kelly-live-voice listening on {where}", flush=True)
uvicorn.Server(config).run(sockets=[sock])

"""Client address resolution that cannot be spoofed by request headers."""

from __future__ import annotations

import ipaddress

_MAX_LENGTH = 64

# Loopback, RFC 1918, link-local and IPv6 ULA ranges: addresses a reverse proxy on the same host,
# Docker network or private network (Render, Fly, nginx sidecar) connects from.
_PROXY_NETWORKS = (
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
)


def _parse_ip(value: str | None) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    if not value:
        return None
    candidate = value.strip()
    if candidate.startswith("[") and "]" in candidate:  # [IPv6]:port
        candidate = candidate[1 : candidate.index("]")]
    elif candidate.count(":") == 1 and "." in candidate:  # IPv4:port
        candidate = candidate.split(":", 1)[0]
    try:
        address = ipaddress.ip_address(candidate)
    except ValueError:
        return None
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped is not None:
        return address.ipv4_mapped
    return address


def is_trusted_proxy(host: str | None) -> bool:
    """True when the direct TCP peer is a loopback/private address (our own reverse proxy)."""
    address = _parse_ip(host)
    if address is None:
        return False
    # Explicit ranges: ipaddress.is_private also covers documentation/benchmark ranges that are
    # globally routable in theory and must not be treated as a trusted proxy.
    return any(address in network for network in _PROXY_NETWORKS if network.version == address.version)


def resolve_client_ip(peer_host: str | None, forwarded_for: str | None = None, real_ip: str | None = None) -> str:
    """Return the best-effort client IP for rate limiting and audit records.

    Forwarding headers are only honoured when the direct peer is a loopback/private address, i.e. a
    reverse proxy on the same host or network (Render, nginx, a Docker sidecar). The right-most
    X-Forwarded-For entry is the address that proxy observed and appended, so a client cannot spoof
    its identity by sending its own X-Forwarded-For header. Direct clients are keyed by their socket
    address and their forwarding headers are ignored.
    """
    peer = (peer_host or "").strip()
    if is_trusted_proxy(peer):
        if forwarded_for:
            for entry in reversed(forwarded_for.split(",")):
                address = _parse_ip(entry)
                if address is not None:
                    return str(address)[:_MAX_LENGTH]
        address = _parse_ip(real_ip)
        if address is not None:
            return str(address)[:_MAX_LENGTH]
    return (peer or "unknown")[:_MAX_LENGTH]

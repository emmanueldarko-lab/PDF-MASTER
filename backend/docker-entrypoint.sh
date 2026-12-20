#!/bin/sh
# Container entrypoint.
#
# Starts as root (the default Docker user) only long enough to make sure a persistent disk
# mounted at /data is writable by the unprivileged appuser (uid 10001). Render mounts disks
# root-owned even when the image's /data was chowned at build time, so without this step
# `alembic upgrade head` would fail with "unable to open database file". After fixing ownership
# the entrypoint drops privileges and execs the container command (CMD / dockerCommand).
set -e

if [ "$(id -u)" = "0" ]; then
    mkdir -p /data/storage /app/var
    chown -R appuser:appuser /data /app/var 2>/dev/null || true
    exec python -c 'import os, sys; os.setgroups([10001]); os.setgid(10001); os.setuid(10001); os.environ["HOME"] = "/home/appuser"; os.execvp(sys.argv[1], sys.argv[1:])' "$@"
fi

exec "$@"

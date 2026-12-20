"""Storage abstraction: local disk for development, MinIO/S3 for production."""

from __future__ import annotations

import io
import logging
import re
from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import Settings, get_settings

logger = logging.getLogger("pdfmaster.storage")

_KEY_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,500}$")


class StorageError(Exception):
    pass


def validate_key(key: str) -> str:
    """Reject traversal, absolute paths, backslashes and empty or dot segments."""
    if not key or "\\" in key or key.startswith("/") or "//" in key:
        raise StorageError("Invalid storage key")
    segments = key.split("/")
    if any(segment in {"", ".", ".."} for segment in segments):
        raise StorageError("Invalid storage key")
    if not _KEY_PATTERN.match(key):
        raise StorageError("Invalid storage key")
    return key


class StorageBackend(ABC):
    name: str = "base"

    @abstractmethod
    def put(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> None: ...

    @abstractmethod
    def get(self, key: str) -> bytes: ...

    @abstractmethod
    def delete(self, key: str) -> None: ...

    @abstractmethod
    def exists(self, key: str) -> bool: ...


class LocalStorage(StorageBackend):
    name = "local"

    def __init__(self, root: Path) -> None:
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        validate_key(key)
        target = (self.root / key).resolve()
        if target != self.root and self.root not in target.parents:
            raise StorageError("Resolved path escapes storage root")
        return target

    def put(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> None:
        target = self._path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_name(target.name + ".part")
        tmp.write_bytes(data)
        tmp.replace(target)

    def get(self, key: str) -> bytes:
        target = self._path(key)
        if not target.is_file():
            raise StorageError("Stored object was not found")
        return target.read_bytes()

    def delete(self, key: str) -> None:
        target = self._path(key)
        try:
            target.unlink(missing_ok=True)
        except OSError as exc:  # pragma: no cover - OS specific
            logger.warning("Could not delete %s: %s", key, exc)

    def exists(self, key: str) -> bool:
        return self._path(key).is_file()


class S3Storage(StorageBackend):
    """S3-compatible object storage using the MinIO client (AWS S3, R2, MinIO, Spaces)."""

    name = "s3"

    def __init__(self, settings: Settings) -> None:
        from minio import Minio  # imported lazily so local mode does not require a client

        endpoint = settings.s3_endpoint.replace("https://", "").replace("http://", "").rstrip("/")
        self.bucket = settings.s3_bucket
        self.client = Minio(
            endpoint,
            access_key=settings.s3_access_key,
            secret_key=settings.s3_secret_key,
            secure=settings.s3_secure,
            region=settings.s3_region or None,
        )
        if not self.client.bucket_exists(self.bucket):
            self.client.make_bucket(self.bucket, location=settings.s3_region or None)

    def put(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> None:
        validate_key(key)
        self.client.put_object(
            self.bucket,
            key,
            io.BytesIO(data),
            length=len(data),
            content_type=content_type,
        )

    def get(self, key: str) -> bytes:
        validate_key(key)
        response = None
        try:
            response = self.client.get_object(self.bucket, key)
            return response.read()
        except Exception as exc:  # minio raises several S3 error subclasses
            raise StorageError("Stored object was not found") from exc
        finally:
            if response is not None:
                response.close()
                response.release_conn()

    def delete(self, key: str) -> None:
        validate_key(key)
        try:
            self.client.remove_object(self.bucket, key)
        except Exception as exc:  # pragma: no cover
            logger.warning("Could not delete %s: %s", key, exc)

    def exists(self, key: str) -> bool:
        validate_key(key)
        try:
            self.client.stat_object(self.bucket, key)
            return True
        except Exception:
            return False


_backend: StorageBackend | None = None
_backend_signature: tuple | None = None


def get_storage(settings: Settings | None = None) -> StorageBackend:
    global _backend, _backend_signature
    settings = settings or get_settings()
    signature = (
        settings.storage_backend,
        str(settings.storage_root),
        settings.s3_endpoint,
        settings.s3_bucket,
    )
    if _backend is None or _backend_signature != signature:
        if settings.storage_backend == "s3":
            _backend = S3Storage(settings)
        else:
            _backend = LocalStorage(settings.storage_root)
        _backend_signature = signature
    return _backend


def reset_storage_cache() -> None:
    global _backend, _backend_signature
    _backend = None
    _backend_signature = None

"""CLI entry point for removing expired temporary files: python -m app.workers.cleanup"""

from __future__ import annotations

import json

from app.services.cleanup import cleanup_expired


def main() -> None:
    result = cleanup_expired()
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

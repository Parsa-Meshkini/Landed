"""Write the FastAPI OpenAPI schema to ../contracts/openapi.json.

Usage (from backend/):  python -m app.scripts.export_openapi [--check]
`--check` exits non-zero if the committed contract is out of date (used in CI).
"""

import json
import sys
from pathlib import Path

from app.main import app

CONTRACT_PATH = Path(__file__).resolve().parents[3] / "contracts" / "openapi.json"


def render() -> str:
    return json.dumps(app.openapi(), indent=2, ensure_ascii=False, sort_keys=False) + "\n"


def main(argv: list[str]) -> int:
    content = render()
    if "--check" in argv:
        current = CONTRACT_PATH.read_text(encoding="utf-8") if CONTRACT_PATH.exists() else ""
        if current != content:
            print(f"{CONTRACT_PATH} is out of date. Run: python -m app.scripts.export_openapi")
            return 1
        print("OpenAPI contract is up to date.")
        return 0
    CONTRACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONTRACT_PATH.write_text(content, encoding="utf-8")
    print(f"Wrote {CONTRACT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

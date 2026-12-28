"""Valida a integridade de docs/data/summary.json. Uso: python scripts/validate_json.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUMMARY = ROOT / "docs" / "data" / "summary.json"
TOTAL_ROWS = 699_635
MAX_BYTES = 1024 * 1024
RATE_RANGE = (0.44, 0.45)
SERVICE_COUNT = 13


def fail(message):
    sys.exit(f"FALHA: {message}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    if not SUMMARY.exists():
        fail(f"{SUMMARY.relative_to(ROOT)} não existe")

    size = SUMMARY.stat().st_size
    if size >= MAX_BYTES:
        fail(f"arquivo com {size} bytes, limite é 1 MB")

    try:
        data = json.loads(SUMMARY.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        fail(f"JSON inválido: {error}")

    cube = data["cube"]
    services = data["metadata"]["services"]
    if len(services) != SERVICE_COUNT:
        fail(f"{len(services)} serviços no metadata, esperado {SERVICE_COUNT}")

    total_n = sum(cell["n"] for cell in cube)
    total_sat = sum(cell["sat"] for cell in cube)
    if total_n != TOTAL_ROWS:
        fail(f"soma de n = {total_n:,}, esperado {TOTAL_ROWS:,}")

    rate = total_sat / total_n
    if not RATE_RANGE[0] <= rate <= RATE_RANGE[1]:
        fail(f"taxa de satisfação {rate:.4f} fora de {RATE_RANGE}")

    for cell in cube:
        for service in services:
            key = service["key"]
            score = cell["scores"].get(key)
            if score is None:
                fail(f"serviço '{key}' ausente em uma célula")
            if score["count"] + score["zeros"] != cell["n"]:
                fail(f"serviço '{key}': count + zeros != n em uma célula")

    print(f"OK  JSON válido, {size / 1024:.1f} KB")
    print(f"OK  soma de n = {total_n:,}")
    print(f"OK  taxa de satisfação = {rate:.4f}")
    print(f"OK  {SERVICE_COUNT} serviços com count + zeros = n em {len(cube)} células")


if __name__ == "__main__":
    main()

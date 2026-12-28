"""Raio-X dos dados brutos (somente leitura). Uso: python scripts/inspect_data.py"""

import csv
import statistics
import sys
from collections import Counter
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
TARGET = "satisfaction"
NULLS = {"", "na", "n/a", "nan", "null", "none"}


def is_null(value):
    return value.strip().lower() in NULLS


def read_columns(path):
    with path.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        header = next(reader)
        columns = [[] for _ in header]
        for line, row in enumerate(reader, start=2):
            if len(row) != len(header):
                sys.exit(f"{path.name}, linha {line}: {len(row)} campos, esperado {len(header)}")
            for column, value in zip(columns, row):
                column.append(value)
    return header, columns


def infer(values):
    """Devolve (tipo, valores convertidos sem os nulos)."""
    present = [v for v in values if not is_null(v)]
    if not present:
        return "vazio", []
    if set(present) <= {"True", "False"}:
        return "bool", present
    for name, cast in (("int", int), ("float", float)):
        try:
            return name, [cast(v) for v in present]
        except ValueError:
            pass
    return "texto", present


def title(text):
    print(f"\n=== {text} ===")


def size_line(path, rows, cols):
    size = path.stat().st_size
    print(f"{path.name}: {rows:,} linhas x {cols} colunas | {size / 1024**2:.2f} MB")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    train_path, test_path = RAW / "train.csv", RAW / "test.csv"

    header, columns = read_columns(train_path)
    test_header, test_columns = read_columns(test_path)
    rows = len(columns[0])
    data = {name: infer(col) for name, col in zip(header, columns)}

    title("DIMENSÕES (MB = 1024² bytes)")
    size_line(train_path, rows, len(header))
    size_line(test_path, len(test_columns[0]), len(test_header))
    print(f"Só no train: {[c for c in header if c not in test_header]}")
    print(f"Só no test:  {[c for c in test_header if c not in header]}")

    title("COLUNAS DO TRAIN")
    print(f"{'coluna':36}{'tipo':8}{'nulos':>8}{'% nulos':>9}{'distintos':>11}")
    for name, col in zip(header, columns):
        nulls = sum(map(is_null, col))
        distinct = len({v for v in col if not is_null(v)})
        print(f"{name:36}{data[name][0]:8}{nulls:>8,}{nulls / rows:>9.2%}{distinct:>11,}")
    if "id" in header:
        ids = columns[header.index("id")]
        print(f"ids duplicados: {len(ids) - len(set(ids))}")

    title(f"ALVO: {TARGET}")
    for value, count in Counter(columns[header.index(TARGET)]).most_common():
        print(f"{value:10}{count:>10,}{count / rows:>9.2%}")

    title("CATEGÓRICAS (candidatas a filtro)")
    for name, col in zip(header, columns):
        if name != TARGET and data[name][0] in ("texto", "bool"):
            counts = Counter(col)
            print(f"\n{name} (cardinalidade {len(counts)})")
            for value, count in counts.most_common():
                print(f"  {value or '(vazio)':22}{count:>10,}{count / rows:>9.2%}")

    numeric = [c for c in header if c != "id" and data[c][0] in ("int", "float")]
    # Nota de serviço = coluna inteira com todos os valores entre 0 e 5.
    ratings = [c for c in numeric if data[c][0] == "int" and 0 <= min(data[c][1]) and max(data[c][1]) <= 5]

    for label, names in (("NUMÉRICAS", [c for c in numeric if c not in ratings]), ("NOTAS DE SERVIÇO (0 a 5)", ratings)):
        title(label)
        print(f"{'coluna':36}{'mín':>8}{'média':>10}{'mediana':>10}{'máx':>8}")
        for name in names:
            v = data[name][1]
            print(f"{name:36}{min(v):>8g}{statistics.fmean(v):>10.2f}{statistics.median(v):>10g}{max(v):>8g}")

    title("DISTRIBUIÇÃO DAS NOTAS (% das linhas)")
    print(f"{'coluna':36}" + "".join(f"{n:>8}" for n in range(6)))
    for name in ratings:
        counts = Counter(data[name][1])
        print(f"{name:36}" + "".join(f"{counts[n] / rows:>8.1%}" for n in range(6)))


if __name__ == "__main__":
    main()

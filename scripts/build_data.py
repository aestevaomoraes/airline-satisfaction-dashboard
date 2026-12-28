"""Gera docs/data/summary.json a partir de data/raw/train.csv. Uso: python scripts/build_data.py"""

import csv
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "raw" / "train.csv"
OUTPUT = ROOT / "docs" / "data" / "summary.json"

EXPECTED_ROWS = 699_635
DELAY_COLUMN = "Arrival Delay in Minutes"

# chave no JSON: (coluna no CSV, rótulo em português)
SERVICES = {
    "wifi": ("Inflight wifi service", "Wi-Fi a bordo"),
    "time_convenience": ("Departure/Arrival time convenient", "Conveniência dos horários"),
    "online_booking": ("Ease of Online booking", "Facilidade de reserva on-line"),
    "gate_location": ("Gate location", "Localização do portão"),
    "food_drink": ("Food and drink", "Comida e bebida"),
    "online_boarding": ("Online boarding", "Embarque on-line"),
    "seat_comfort": ("Seat comfort", "Conforto do assento"),
    "entertainment": ("Inflight entertainment", "Entretenimento a bordo"),
    "onboard_service": ("On-board service", "Atendimento a bordo"),
    "leg_room": ("Leg room service", "Espaço para as pernas"),
    "baggage": ("Baggage handling", "Manuseio de bagagem"),
    "checkin": ("Checkin service", "Check-in"),
    "cleanliness": ("Cleanliness", "Limpeza"),
}

# filtro: (coluna no CSV, {valor original: rótulo})
CATEGORIES = {
    "class": ("Class", {"Business": "Executiva", "Eco Plus": "Econômica Plus", "Eco": "Econômica"}),
    "travel_type": ("Type of Travel", {"Business travel": "Negócios", "Personal Travel": "Pessoal"}),
    "customer_type": ("Customer Type", {"Loyal Customer": "Fiel", "disloyal Customer": "Não fiel"}),
    "gender": ("Gender", {"Female": "Feminino", "Male": "Masculino"}),
}

AGE_GROUPS = ["< 18", "18–29", "30–44", "45–59", "60+"]
DISTANCE_GROUPS = ["Curta (< 500)", "Média (500–1.499)", "Longa (1.500–2.499)", "Muito longa (2.500+)"]
DELAY_GROUPS = ["Sem atraso (0 min)", "Curto (1–15 min)", "Médio (16–60 min)", "Longo (> 60 min)", "Sem informação"]

DIMENSIONS = [*CATEGORIES, "age_group", "distance_group"]


def age_group(age):
    return AGE_GROUPS[(age >= 18) + (age >= 30) + (age >= 45) + (age >= 60)]


def distance_group(distance):
    return DISTANCE_GROUPS[(distance >= 500) + (distance >= 1500) + (distance >= 2500)]


def delay_group(raw):
    if not raw.strip():
        return DELAY_GROUPS[4]
    minutes = float(raw)
    assert minutes >= 0, f"atraso negativo: {raw}"
    return DELAY_GROUPS[(minutes > 0) + (minutes > 15) + (minutes > 60)]


def new_cell():
    return {
        "n": 0,
        "sat": 0,
        "delay_buckets": {label: {"n": 0, "sat": 0} for label in DELAY_GROUPS},
        "dist_buckets": {label: {"n": 0, "sat": 0} for label in DISTANCE_GROUPS},
        "scores": {key: {"sum": 0, "count": 0, "zeros": 0} for key in SERVICES},
    }


def aggregate():
    """Uma passada pelo CSV: monta o cubo e, à parte, totais de controle."""
    cube = {}
    control = Counter()
    with SOURCE.open(newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            assert row["satisfaction"] in ("True", "False"), f"alvo inesperado: {row['satisfaction']}"
            sat = row["satisfaction"] == "True"
            for column, labels in CATEGORIES.values():
                assert row[column] in labels, f"{column} inesperado: {row[column]}"
            distance = distance_group(int(row["Flight Distance"]))
            delay = delay_group(row[DELAY_COLUMN])
            key = (
                *(row[column] for column, _ in CATEGORIES.values()),
                age_group(int(row["Age"])),
                distance,
            )
            cell = cube.get(key) or cube.setdefault(key, new_cell())

            for target in (cell, cell["delay_buckets"][delay], cell["dist_buckets"][distance]):
                target["n"] += 1
                target["sat"] += sat
            control["rows"] += 1
            control["sat"] += sat
            control["delay_null"] += delay == DELAY_GROUPS[4]

            for name, (column, _) in SERVICES.items():
                score = int(row[column])
                assert 0 <= score <= 5, f"{column} fora de 0–5: {score}"
                if score:
                    cell["scores"][name]["sum"] += score
                    cell["scores"][name]["count"] += 1
                    control[name, "sum"] += score
                else:
                    cell["scores"][name]["zeros"] += 1
                    control[name, "zeros"] += 1
    return cube, control


def build(cube, control):
    rows = control["rows"]
    services = []
    for name, (column, label) in SERVICES.items():
        zeros = control[name, "zeros"]
        services.append({
            "key": name,
            "column": column,
            "label": label,
            "mean": round(control[name, "sum"] / (rows - zeros), 4),
            "count": rows - zeros,
            "zeros": zeros,
            "zero_pct": round(100 * zeros / rows, 2),
        })

    filters = {
        name: [{"value": value, "label": label} for value, label in labels.items()]
        for name, (_, labels) in CATEGORIES.items()
    }
    filters["age_group"] = [{"value": g, "label": g} for g in AGE_GROUPS]
    filters["distance_group"] = [{"value": g, "label": g} for g in DISTANCE_GROUPS]

    order = [[option["value"] for option in filters[name]] for name in DIMENSIONS]
    keys = sorted(cube, key=lambda key: [values.index(v) for values, v in zip(order, key)])

    return {
        "metadata": {
            "source": "Kaggle Playground Series S6E10 — train.csv",
            "total_records": rows,
            "satisfied": control["sat"],
            "satisfaction_rate": round(control["sat"] / rows, 6),
            "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "methodology": (
                "Satisfação = satisfaction True. Nas médias dos serviços, a nota 0 é tratada como "
                "não avaliado e excluída; a quantidade de zeros é informada à parte. "
                f"Passageiros sem atraso de chegada registrado ({control['delay_null']}) entram em "
                "todas as contagens, na faixa 'Sem informação'."
            ),
            "delay_groups": DELAY_GROUPS,
            "services": services,
        },
        "filters": filters,
        "cube": [{**dict(zip(DIMENSIONS, key)), **cube[key]} for key in keys],
    }


def check(summary, control):
    """Confere o JSON já gravado contra os totais contados direto do CSV."""
    cube = summary["cube"]
    total_n = sum(c["n"] for c in cube)
    total_sat = sum(c["sat"] for c in cube)

    def ok(condition, message):
        assert condition, message
        print(f"  OK  {message}")

    print("Asserts:")
    ok(total_n == EXPECTED_ROWS == control["rows"], f"soma de n = {total_n:,}")
    rate = control["sat"] / control["rows"]
    ok(abs(total_sat / total_n - rate) < 0.0001, f"taxa do cubo {total_sat / total_n:.6f} = taxa do train {rate:.6f}")
    for field in ("delay_buckets", "dist_buckets"):
        ok(
            all(sum(b[m] for b in c[field].values()) == c[m] for c in cube for m in ("n", "sat")),
            f"{field} fecha com n e sat em todas as células",
        )
    null_delays = sum(c["delay_buckets"][DELAY_GROUPS[4]]["n"] for c in cube)
    ok(null_delays == control["delay_null"], f"atrasos sem informação = {null_delays}")
    ok(
        all(s["count"] + s["zeros"] == c["n"] for c in cube for s in c["scores"].values()),
        "count + zeros = n nos 13 serviços",
    )
    ok(
        all(
            sum(c["scores"][name][m] for c in cube) == control[name, m]
            for name in SERVICES
            for m in ("sum", "zeros")
        ),
        "somas e zeros por serviço batem com o CSV",
    )


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    cube, control = aggregate()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(build(cube, control), ensure_ascii=False, separators=(",", ":"))
    OUTPUT.write_text(text, encoding="utf-8")

    check(json.loads(OUTPUT.read_text(encoding="utf-8")), control)
    size = OUTPUT.stat().st_size
    print(f"Células no cubo: {len(cube)}")
    print(f"{OUTPUT.relative_to(ROOT).as_posix()}: {size / 1024:.1f} KB ({size / 1024**2:.2f} MB)")


if __name__ == "__main__":
    main()

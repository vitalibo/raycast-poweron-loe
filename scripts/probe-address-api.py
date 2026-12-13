"""Walks the LOE address lookup (otg -> city -> street -> accounts) for Lviv and prints the response fields.

Personal-looking values (names, account numbers, phones) are masked. Run: python3 -I scripts/probe-address-api.py
"""
import json
import re
import sys
import urllib.parse
import urllib.request

# Address lookup lives on a separate host from the schedules (see the site's axios client `Yl`).
BASE = "https://power-api.loe.lviv.ua/api/"
PERSONAL = re.compile(r"name|surname|father|acc|rahun|phone|tel|email|pib|person|fio|owner", re.I)
SAFE = re.compile(r"^(id|@id|@type|otg|otg_id|city|street|building|buildingName|cherg|chergGpv|group|gpv)$", re.I)


def get(path):
    req = urllib.request.Request(BASE + path, headers={"Accept": "application/json", "User-Agent": "loe-probe"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.load(r)
    if isinstance(data, dict):
        data = data.get("hydra:member", data.get("member", data))
    return data


def show(label, items, n=2):
    print(f"\n== {label}: {len(items)} items; keys: {sorted(items[0].keys()) if items else '-'}")
    for it in items[:n]:
        print("  ", {k: ("***" if PERSONAL.search(k) and not SAFE.match(k) else v) for k, v in it.items()})


def pick(items, needle):
    return next((i for i in items if needle.lower() in json.dumps(i, ensure_ascii=False).lower()), items[0])


otgs = get("pw_otgs?pagination=false")
show("otgs", otgs)
otg = pick(otgs, "Львівськ")
print("-> otg", otg.get("id"), otg.get("name"))

cities = get(f"pw_cities?pagination=false&otg.id={otg['id']}")
show("cities", cities)
city = pick(cities, "Львів")
print("-> city", city.get("id"), city.get("name"))

streets = get(f"pw_streets?pagination=false&city.id={city['id']}")
show("streets", streets)
street = pick(streets, sys.argv[1] if len(sys.argv) > 1 else "Городоцька")
print("-> street", street.get("id"), street.get("name"))

accounts = get(f"pw_accounts?pagination=false&city.id={city['id']}&street.id={street['id']}")
show("accounts (by street)", accounts, n=3)
buildings = sorted({str(a.get("buildingName") or a.get("building", {}).get("name", "?")) for a in accounts if isinstance(a, dict)})
print(f"   distinct buildings: {len(buildings)} e.g. {buildings[:10]}")

if buildings:
    b = urllib.parse.quote(buildings[0])
    one = get(f"pw_accounts?pagination=false&city.id={city['id']}&street.id={street['id']}&buildingName={b}")
    show(f"accounts (building {buildings[0]})", one, n=3)

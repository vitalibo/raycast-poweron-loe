"""Lists current outages ("відключення в мережі на цей час") from pw_accidents: for the whole community, a city,
and optionally a street. Run: python3 -I scripts/probe-accidents.py [city] [street]
Defaults: Львівська громада, city Львів.
"""
import json
import sys
import urllib.parse
import urllib.request

BASE = "https://power-api.loe.lviv.ua/api/"


def get_raw(path):
    req = urllib.request.Request(BASE + path, headers={"Accept": "application/ld+json", "User-Agent": "loe-probe"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def members(data):
    if isinstance(data, list):
        return data, None
    return data.get("hydra:member", data.get("member", [])), data.get("hydra:totalItems", data.get("totalItems"))


def find(items, name):
    exact = [i for i in items if (i.get("name") or "").strip().lower() == name.lower()]
    return (exact or [i for i in items if name.lower() in (i.get("name") or "").lower()] or [None])[0]


def show(label, path):
    data = get_raw(path)
    items, total = members(data)
    print(f"\n== {label}: {len(items)} on page 1, total={total}")
    print("   path:", path)
    if not items:
        return
    print("   keys:", sorted(items[0].keys()))
    for it in items[:3]:
        print("  ", json.dumps(it, ensure_ascii=False)[:600])
    if isinstance(data, dict) and "hydra:view" in data:
        print("   view:", data["hydra:view"])


city_name = sys.argv[1] if len(sys.argv) > 1 else "Львів"
street_name = sys.argv[2] if len(sys.argv) > 2 else None

otg = find(members(get_raw("pw_otgs?pagination=false"))[0], "Львівська")
print("otg:", otg["id"], otg["name"])
city = find(members(get_raw(f"pw_cities?pagination=false&otg.id={otg['id']}"))[0], city_name)
print("city:", city and (city["id"], city["name"]))

show("accidents (otg)", f"pw_accidents?page=1&otg.id={otg['id']}")
if city:
    show("accidents (city)", f"pw_accidents?page=1&otg.id={otg['id']}&city.id={city['id']}")
    if street_name:
        street = find(members(get_raw(f"pw_streets?pagination=false&city.id={city['id']}"))[0], street_name)
        print("street:", street and (street["id"], street["name"]))
        if street:
            q = f"pw_accidents?page=1&otg.id={otg['id']}&city.id={city['id']}&street.id={street['id']}"
            show("accidents (street)", q)

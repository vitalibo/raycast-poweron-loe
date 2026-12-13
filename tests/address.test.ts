import { describe, expect, it } from "vitest";
import { buildingsFromAccounts, type Account } from "../src/lib/address";
import { membersOf } from "../src/lib/collection";

// Shaped like power-api.loe.lviv.ua/api/pw_accounts?city.id=298&street.id=3033 (14.12.2026), trimmed.
const accounts: Account[] = [
  { id: 39122, buildingName: "5", chergGpv: "1.1" },
  { id: 350296, buildingName: "8", chergGpv: "1.1" },
  { id: 363019, buildingName: "6-А", chergGpv: "1.1" },
  { id: 789740, buildingName: "15", chergGpv: "1.1" },
  { id: 1, buildingName: "15", chergGpv: "1.1" },
  { id: 2, buildingName: "6", chergGpv: "2.2" },
  { id: 3, buildingName: "6", chergGpv: "1.1" },
  { id: 4, buildingName: "2", chergGpv: "" },
  { id: 5, buildingName: " ", chergGpv: "3.1" },
];

describe("buildingsFromAccounts", () => {
  const buildings = buildingsFromAccounts(accounts);

  it("sorts buildings naturally and merges accounts of one building", () => {
    expect(buildings.map((b) => b.name)).toEqual(["5", "6", "6-А", "8", "15"]);
    expect(buildings.find((b) => b.name === "15")?.groups).toEqual(["1.1"]);
  });

  it("keeps every group of a building split between groups", () => {
    expect(buildings.find((b) => b.name === "6")?.groups).toEqual(["1.1", "2.2"]);
  });

  it("drops buildings without a group or a name", () => {
    expect(buildings.find((b) => b.name === "2")).toBeUndefined();
  });
});

describe("membersOf", () => {
  it("reads all three collection shapes", () => {
    expect(membersOf([1, 2])).toEqual([1, 2]);
    expect(membersOf({ "hydra:member": [1] })).toEqual([1]);
    expect(membersOf({ member: [2] })).toEqual([2]);
    expect(membersOf(null)).toEqual([]);
  });
});

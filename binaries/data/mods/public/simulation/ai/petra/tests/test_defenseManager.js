import { EntityCollection } from "simulation/ai/common-api/entitycollection.js";
import { DefenseManager } from "simulation/ai/petra/defenseManager.js";
import { GarrisonManager } from "simulation/ai/petra/garrisonManager.js";

globalThis.PlayerID = 1;

const unit = id =>
{
	const metadata = { "plan": 7 };
	return {
		"id": () => id,
		"position": () => [id, 0],
		"hasClass": c => c == "Unit",
		"hasClasses": () => true,
		"canGarrison": () => true,
		"garrison": () => {},
		"getMetadata": (player, key) => metadata[key],
		"setMetadata": (player, key, value) => { metadata[key] = value; }
	};
};

const holder = {
	"id": () => 100,
	"position": () => [0, 0],
	"hasClass": () => false,
	"hitpoints": () => 1,
	"maxHitpoints": () => 1,
	"garrisonEjectHealth": () => 0,
	"garrisonMax": () => "2",
	"garrisonedSlots": () => 0,
	"getGarrisonArrowClasses": () => [],
	"getMetadata": () => 1,
	"setMetadata": () => {}
};

export default function()
{
	// Five units of an attack plan, and a decaying holder that fits only two of them.
	const units = new Map([1, 2, 3, 4, 5].map(id => [id, unit(id)]));
	const removed = [];
	const garrisonManager = new GarrisonManager();
	const gameState = {
		"ai": {
			"HQ": { garrisonManager, "attackManager": { "getPlan": () => ({ "removeUnit": ent => removed.push(ent.id()) }) } },
			"accessibility": { "getAccessValue": () => 1 },
			"Config": { "debug": 0 }
		},
		"getOwnUnits": () => new EntityCollection(null, units)
	};
	const defenseManager = Object.create(DefenseManager.prototype);
	const data = { "min": 10, "type": GarrisonManager.TYPE_DECAY };

	TS_ASSERT(defenseManager.garrisonUnitsInside(gameState, holder, data));
	TS_ASSERT_EQUALS(garrisonManager.numberOfGarrisonedSlots(holder), 2);
	// Only the two nearest units leave their plan; the others keep attacking.
	TS_ASSERT_UNEVAL_EQUALS(removed, [1, 2]);

	// Once full, asking again does nothing.
	TS_ASSERT(!defenseManager.garrisonUnitsInside(gameState, holder, data));
	TS_ASSERT_UNEVAL_EQUALS(removed, [1, 2]);
}

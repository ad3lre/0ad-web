function Trigger() {}

Trigger.prototype.Schema =
	"<a:component type='system'/><empty/>";

class TriggerCallback
{
	/**
	 * Define a callback to be invoked on the Trigger component.
	 * @param {string} action - Name of the method to call on the Trigger component.
	 * @param {any} [args] - Arguments to pass to the method.
	 */
	constructor(action, args)
	{
		this.action = action;
		this.args = args;
	}
}

Engine.RegisterGlobal("TriggerCallback", TriggerCallback);

/**
 * Events that triggers can listen to.
 */
Trigger.prototype.eventNames =
	[
		"OnAttackDetected",
		"OnCinemaPathEnded",
		"OnCinemaQueueEnded",
		"OnConstructionStarted",
		"OnDiplomacyChanged",
		"OnDeserialized",
		"OnInitGame",
		"OnInterval",
		"OnEntityRenamed",
		"OnOwnershipChanged",
		"OnPlayerCommand",
		"OnPlayerDefeated",
		"OnPlayerWon",
		"OnRange",
		"OnResearchFinished",
		"OnResearchQueued",
		"OnStructureBuilt",
		"OnTrainingFinished",
		"OnTrainingQueued",
		"OnTreasureCollected"
	];

Trigger.prototype.Init = function()
{
	// Difficulty used by trigger scripts (as defined in data/settings/trigger_difficulties.json).
	this.difficulty = undefined;

	// Stores arrays of trigger point entities keyed by their reference names.
	this.triggerPoints = {};

	// Stores individual triggers (registered by trigger scripts) by event, by name.
	// They each specify an action -- i.e. method on this component -- to be executed when fired.
	this.triggers = {};
	for (const eventName of this.eventNames)
		this.triggers[eventName] = {};
};

Trigger.prototype.RegisterTriggerPoint = function(ref, ent)
{
	(this.triggerPoints[ref] ??= []).push(ent);
};

Trigger.prototype.RemoveRegisteredTriggerPoint = function(ref, ent)
{
	const points = this.triggerPoints[ref];
	if (!points)
	{
		warn(`Trigger.prototype.RemoveRegisteredTriggerPoint: No trigger points found with ref ${ref}.`);
		return;
	}
	const i = this.triggerPoints[ref].indexOf(ent);
	if (i == -1)
	{
		warn(`Trigger.prototype.RemoveRegisteredTriggerPoint: Entity ${ent} wasn't found under the trigger points with ref ${ref}.`);
		return;
	}
	this.triggerPoints[ref].splice(i, 1);
};

Trigger.prototype.GetTriggerPoints = function(ref)
{
	return this.triggerPoints[ref] || [];
};

/**
 * Create a trigger listening to a specific event.
 *
 * @param {string} event - One of the eventNames.
 * @param {TriggerCallback} callback - Callback to invoke when the event occurs.
 * @param {boolean} [enable] - Whether to enable the trigger right away.
 * @param {string} [name] - Name, which in combination with event uniquely identifies the trigger.
 *     Can be passed to DisableTrigger and EnableTrigger later. Defaults to callback.action.
 * @param {Object} [eventInfo] - Additional event parameters required for some events.

 *     For the 'OnRange' event:
 * @param {number[]} [eventInfo.entities] - IDs of the source entities for the range query.
 *     They must have the TriggerPoint compponent.
 * @param {number[]} [eventInfo.players] - IDs of players for whose entities to watch out for.
 * @param {number} [eventInfo.minRange] - Minimum range for the query.
 * @param {number} [eventInfo.maxRange] - Maximum range for the query, -1 for no maxmimum.
 * @param {number} [eventInfo.requiredComponent] - ID of a component entities need to have in order to be considered.
 *     E.g. IID_UnitAI. Or none if 0.
 *
 *     For the 'OnInterval' event:
 * @param {number} [eventInfo.interval] - The interval between to calls in milliseconds.
 * @param {number} [eventInfo.delay] - Delay before calling it for the first time. Defaults to 0.
 */
Trigger.prototype.RegisterTrigger = function(event, callback, enable, eventInfo, name)
{
	const eventTriggers = this.triggers[event];
	if (!eventTriggers)
	{
		warn(`Trigger.prototype.RegisterTrigger: Invalid trigger event '${event}' specified.`);
		return;
	}
	if (eventTriggers[name])
	{
		warn(`Trigger.prototype.RegisterTrigger: Trigger with name '${name}' listening to event '${event}' has been registered before. Aborting...`);
		return;
	}

	if (!name)
		name = callback.action;

	// Clone the event info to be sure it's only modified locally later.
	const triggerData = { "callback": callback, "enabled": false, "eventInfo": eventInfo && clone(eventInfo) };
	eventTriggers[name] = triggerData;

	if (event == "OnRange")
	{
		if (!triggerData.eventInfo)
		{
			warn(`RegisterTrigger: 'OnRange' trigger with name '${name}' doesn't specify eventInfo.`);
			return;
		}
		if (!triggerData.eventInfo.entities)
		{
			warn(`Trigger.prototype.RegisterTrigger: 'OnRange' trigger with name '${name}' doesn't specifiy eventInfo.entities.`);
			return;
		}
		triggerData.eventInfo.queries = [];
		for (const ent of triggerData.eventInfo.entities)
		{
			const cmpTriggerPoint = Engine.QueryInterface(ent, IID_TriggerPoint);
			if (!cmpTriggerPoint)
			{
				warn(`Trigger.prototype.RegisterTrigger: Entity ${ent} of eventInfo.entities lacks the TriggerPoint component.`);
				continue;
			}
			triggerData.eventInfo.queries.push(cmpTriggerPoint.RegisterRangeTrigger(name, triggerData.eventInfo));
		}
	}

	if (enable)
		this.EnableTrigger(event, name);
};

/**
 * Disable an existing trigger.
 *
 * @param {string} event - Event that the trigger is listening to.
 * @param {string} name - Name of the trigger.
 */
Trigger.prototype.DisableTrigger = function(event, name)
{
	const trigger = this.triggers[event][name];
	if (!trigger)
	{
		warn(`Trigger.prototype.DisableTrigger: Trigger with name '${name}' listening to event '${event}' doesn't exist.'`);
		return;
	}

	// Handle the special cases of 'OnRange' and 'OnInterval' events.
	if (event == "OnInterval")
	{
		if (!trigger.eventInfo.timer) // don't disable it a second time
			return;
		const cmpTimer = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer);
		cmpTimer.CancelTimer(trigger.eventInfo.timer);
		trigger.eventInfo.timer = null;
	}
	else if (event == "OnRange")
	{
		if (!trigger.eventInfo.queries)
		{
			warn(`Trigger.prototype.DisableTrigger: Range query of 'OnRange' trigger with name '${name}' hasn't been set up.`);
			return;
		}
		const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
		for (const query of trigger.eventInfo.queries)
			cmpRangeManager.DisableActiveQuery(query);
	}

	trigger.enabled = false;
};

Trigger.prototype.DisableAllTriggers = function()
{
	for (const event of this.eventNames)
		for (const name in this.triggers[event])
			this.DisableTrigger(event, name);
};

/**
 * Enable an existing trigger.
 *
 * @param {string} event - Event the trigger is listening to.
 * @param {string} name - Name of the trigger.
 */
Trigger.prototype.EnableTrigger = function(event, name)
{
	const trigger = this.triggers[event][name];
	if (!trigger)
	{
		warn(`Trigger.prototype.EnableTrigger: Trigger with name '${name}' listening to event '${event}' doesn't exist.'`);
		return;
	}

	// Handle the special cases of 'OnRange' and 'OnInterval' events.
	if (event == "OnInterval")
	{
		if (trigger.eventInfo.timer) // don't enable it a second time
			return;
		if (!trigger.eventInfo.interval)
		{
			warn(`Trigger.prototype.EnableTrigger: 'OnInterval' trigger with name '${name}' doesn't specifiy eventInfo.interval.`);
			return;
		}
		const cmpTimer = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer);
		trigger.eventInfo.timer = cmpTimer.SetInterval(this.entity, IID_Trigger, "InvokeCallback",
			trigger.eventInfo.delay || 0, trigger.eventInfo.interval, trigger.callback);
	}
	else if (event == "OnRange")
	{
		if (!trigger.eventInfo.queries)
		{
			warn(`Trigger.prototype.EnableTrigger: Range query of 'OnRange' trigger with name '${name}' hasn't been set up.`);
			return;
		}
		const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
		for (const query of trigger.eventInfo.queries)
			cmpRangeManager.EnableActiveQuery(query);
	}

	trigger.enabled = true;
};

Trigger.prototype.OnGlobalInitGame = function(msg)
{
	this.CallEvent("OnInitGame", {});
};

Trigger.prototype.OnGlobalConstructionFinished = function(msg)
{
	this.CallEvent("OnStructureBuilt", { "building": msg.newentity, "foundation": msg.entity });
};

Trigger.prototype.OnGlobalTrainingFinished = function(msg)
{
	this.CallEvent("OnTrainingFinished", msg);
	// The data for this one is {"entities": createdEnts,
	//							 "owner": cmpOwnership.GetOwner(),
	//							 "metadata": metadata}
	// See function "SpawnUnits" in ProductionQueue for more details
};

Trigger.prototype.OnGlobalResearchFinished = function(msg)
{
	this.CallEvent("OnResearchFinished", msg);
	// The data for this one is { "player": playerID, "tech": tech }
};

Trigger.prototype.OnGlobalCinemaPathEnded = function(msg)
{
	this.CallEvent("OnCinemaPathEnded", msg);
};

Trigger.prototype.OnGlobalCinemaQueueEnded = function(msg)
{
	this.CallEvent("OnCinemaQueueEnded", msg);
};

Trigger.prototype.OnGlobalDeserialized = function(msg)
{
	this.CallEvent("OnDeserialized", msg);
};

Trigger.prototype.OnGlobalEntityRenamed = function(msg)
{
	this.CallEvent("OnEntityRenamed", msg);
};

Trigger.prototype.OnGlobalOwnershipChanged = function(msg)
{
	this.CallEvent("OnOwnershipChanged", msg);
	// data is {"entity": ent, "from": playerId, "to": playerId}
};

Trigger.prototype.OnGlobalPlayerDefeated = function(msg)
{
	this.CallEvent("OnPlayerDefeated", msg);
};

Trigger.prototype.OnGlobalPlayerWon = function(msg)
{
	this.CallEvent("OnPlayerWon", msg);
};

Trigger.prototype.OnGlobalDiplomacyChanged = function(msg)
{
	this.CallEvent("OnDiplomacyChanged", msg);
};

/**
 * Execute a callback after a certain delay.
 *
 * @param {number} delay - Delay in milliseconds.
 * @param {TriggerCallback} callback - Callback to invoke.
 * @return {number} - ID of the timer, with which it can be cancelled on the Timer component.
 */
Trigger.prototype.DoAfterDelay = function(delay, callback)
{
	const cmpTimer = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer);
	return cmpTimer.SetTimeout(SYSTEM_ENTITY, IID_Trigger, "InvokeCallback", delay, callback);
};

/**
 * Execute a callback repeatedly after a certain delay.
 *
 * @param {number} interval - Interval in milleseconds between consecutive calls.
 * @param {TriggerCallback} callback - Callback to invoke.
 * @param {number} [delay] - Initial delay in milleseconds before the first calls. Defaults to the interval.
 * @return {number} - ID of the timer, with which it can be cancelled on the Timer component.
s */
Trigger.prototype.DoRepeatedly = function(interval, callback, delay)
{
	const cmpTimer = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer);
	return cmpTimer.SetInterval(SYSTEM_ENTITY, IID_Trigger, "InvokeCallback", delay ?? interval, interval, callback);
};

/**
 * Fire all triggers listening to a given event, i.e. invoke their callbacks.
 * Either called directlty from other simulation scripts or from message listeners in this file.
 *
 * @param {string} event - One of the eventNames.
 * @param {any} eventData - Data about the event, to be passed to the callbacks.
 */
Trigger.prototype.CallEvent = function(event, eventData)
{
	const eventTriggers = this.triggers[event];
	if (!eventTriggers)
	{
		warn(`Trigger.prototype.CallEvent: Event '${event}' doesn't exist.'`);
		return;
	}

	for (const name in eventTriggers)
	{
		const trigger = eventTriggers[name];
		if (trigger.enabled)
			this.InvokeCallback(trigger.callback, eventData, trigger.eventInfo);
	}
};

/**
 * Fire a single trigger (i.e. invoke its callback), as if the event it is listening to had ocurred.
 *
 * @param {string} event - Event that the trigger is listening to.
 * @param {string} name - Name of the trigger.
 * @param {string} eventData - Data to be passed to the callbacks.
 * @param {boolean} [evenIfDisabled] - Whether to fire it even if it is currently disabled.
 */
Trigger.prototype.CallTrigger = function(event, name, eventData, evenIfDisabled = true)
{
	const trigger = this.triggers[event]?.[name];
	if (!trigger)
	{
		warn(`Trigger.prototype.CallTrigger: Trigger with name '${name}' listening to event '${event}' doesn't exist.'`);
		return;
	}

	if (!evenIfDisabled && !trigger.triggerData.enabled)
		return;

	this.InvokeCallback(trigger.callback, eventData, trigger.eventInfo);
};


/**
 * Invoke a callback. Intended for internal use, prefer CallEvent or CallTrigger.
 */
Trigger.prototype.InvokeCallback = function(callback, eventData, eventInfo)
{
	if (!(callback instanceof TriggerCallback))
	{
		warn(`Trigger.prototype.InvokeCallback: callback isn't an instance of TriggerCallback.`);
		return;
	}
	const action = this[callback.action];
	if (action)
	{
		if (callback.args)
			action.call(this, callback.args, eventData, eventInfo);
		else
			action.call(this, eventData, eventInfo);
	}
	else
		warn(`Trigger.prototype.InvokeCallback: Specified method/action '${callback.action}' doesn't exist.`);
};

/**
 * Level of difficulty used by trigger scripts.
 */
Trigger.prototype.GetDifficulty = function()
{
	return this.difficulty;
};

Trigger.prototype.SetDifficulty = function(diff)
{
	this.difficulty = diff;
};

Engine.RegisterSystemComponentType(IID_Trigger, "Trigger", Trigger);

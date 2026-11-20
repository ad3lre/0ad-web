warn("loading the triggers file");

//
// Trigger listeners
//

// every function just logs when it gets fired, and shows the data
Trigger.prototype.StructureBuiltAction = function(data)
{
	warn("The OnStructureBuilt event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.ConstructionStartedAction = function(data)
{
	warn("The OnConstructionStarted event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.TrainingFinishedAction = function(data)
{
	warn("The OnTrainingFinished event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.TrainingQueuedAction = function(data)
{
	warn("The OnTrainingQueued event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.ResearchFinishedAction = function(data)
{
	warn("The OnResearchFinished event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.ResearchQueuedAction = function(data)
{
	warn("The OnResearchQueued event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.OwnershipChangedAction = function(data)
{
	warn("The OnOwnershipChanged event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.PlayerCommandAction = function(data)
{
	warn("The OnPlayerCommand event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.AttackDetectedAction = function(data)
{
	warn("The OnAttackDetected event happened with the following data:");
	warn(uneval(data));
};

Trigger.prototype.IntervalAction = function(data)
{
	warn("The OnInterval event happened with the following data:");
	warn(uneval(data));
	this.numberOfTimerTrigger++;
	if (this.numberOfTimerTrigger >= this.maxNumberOfTimerTrigger)
		this.DisableTrigger("OnInterval", "IntervalAction");

	// try out the dialog
	var cmpGUIInterface = Engine.QueryInterface(SYSTEM_ENTITY, IID_GuiInterface);
	cmpGUIInterface.PushNotification({
		"type": "dialog",
		"players": [1, 2, 3, 4, 5, 6, 7, 8],
		"dialogName": "yes-no",
		"data": {
			"text": {
				"caption": {
					"message": markForTranslation("Testing the yes-no dialog. Do you want to say sure or rather not?"),
					"translateMessage": true,
				},
			},
			"button1": {
				"caption": {
					"message": markForTranslation("Sure"),
					"translateMessage": true,
				},
				"tooltip": {
					"message": markForTranslation("Say sure"),
					"translateMessage": true,
				},
			},
			"button2": {
				"caption": {
					"message": markForTranslation("Rather not"),
					"translateMessage": true,
				},
				"tooltip": {
					"message": markForTranslation("Say rather not"),
					"translateMessage": true,
				},
			},

		},
	});
};

Trigger.prototype.RangeAction = function(data)
{
	warn("The OnRange event happened with the following data:");
	warn(uneval(data));
};

{
	const cmpTrigger = Engine.QueryInterface(SYSTEM_ENTITY, IID_Trigger);

	// Register and activate all possible triggers
	cmpTrigger.RegisterTrigger("OnStructureBuilt", new TriggerCallback("StructureBuiltAction"), true);
	cmpTrigger.RegisterTrigger("OnConstructionStarted", new TriggerCallback("ConstructionStartedAction"), true);
	cmpTrigger.RegisterTrigger("OnTrainingFinished", new TriggerCallback("TrainingFinishedAction"), true);
	cmpTrigger.RegisterTrigger("OnTrainingQueued", new TriggerCallback("TrainingQueuedAction"), true);
	cmpTrigger.RegisterTrigger("OnResearchFinished", new TriggerCallback("ResearchFinishedAction"), true);
	cmpTrigger.RegisterTrigger("OnResearchQueued", new TriggerCallback("ResearchQueuedAction"), true);
	cmpTrigger.RegisterTrigger("OnOwnershipChanged", new TriggerCallback("OwnershipChangedAction"), true);
	cmpTrigger.RegisterTrigger("OnPlayerCommand", new TriggerCallback("PlayerCommandAction"), true);
	cmpTrigger.RegisterTrigger("OnAttackDetected", new TriggerCallback("AttackDetectedAction"), true);

	cmpTrigger.numberOfTimerTrigger = 0;
	cmpTrigger.maxNumberOfTimerTrigger = 3; // execute it 3 times maximum

	cmpTrigger.RegisterTrigger("OnInterval", new TriggerCallback("IntervalAction", { "data": "example" }), true, {
		"delay": 10 * 1000,
		"interval": 5 * 1000,
	});

	cmpTrigger.RegisterTrigger("OnRange", new TriggerCallback("RangeAction"), true, {
		"entities": cmpTrigger.GetTriggerPoints("A"), // central points to calculate the range circles
		"players": [1], // only count entities of player 1
		"maxRange": 40,
		"requiredComponent": IID_UnitAI, // only count units in range
	});
}

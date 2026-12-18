# GM Notebook next-pass feature list

## First playtest

Build for an original Paragon-style tabletop one-shot with a target of under three hours. The GM uses the app privately. Each individual starts with their own pool of ten dice in the first game. Also support a shared pool as a configurable alternative. For each result of 1 on a rolled pool die, remove one die from the relevant pool. Let the GM configure die size, which results count as success, when pools reset, and what to do if one runs out. Use d6 in the example as an illustration.

Example: Wren starts with 10 dice, rolls 6, and gets two 1s. Wren’s pool now has 8 dice and Ivo’s pool stays at 10. In a shared-pool game, the same losses apply to the one shared pool instead. A bonus die should show which pool, if any, it belongs to before the roll is recorded.

## Proposed additions

| Item | Feature | What the GM can do |
| --- | --- | --- |
| **22** | Contest and battle workspace | Set up the sides and stakes for player-vs-player, player-vs-NPC, NPC-vs-NPC, or GM-controlled opposition. Show relevant participants, rules, current turn if used, pending decisions, and the recorded outcome. Use a simple one-roll contest or a sequence of phases. |
| **23** | Named checks and roll guidance | Define checks such as Intelligence, Resolve, or a freeform contest. Record when a roll is called for, when to resolve it in the fiction, who rolls, what dice they may use, and how to read the result. Show this guidance in context and let the GM override it. |
| **24** | Individual and shared dice pools with attrition | Make 10 dice per individual the first-game preset. Offer a separate shared-pool setting. Remove exactly one die from the relevant pool for each 1 that belongs to it. Support digital rolls and entry of physical results. Show pool owner, available dice, dice rolled, dice removed, and remaining dice. Keep reset or replenishment explicit. |
| **25** | Buffs, penalties, and conditions | Let the GM apply named modifiers to a participant or a side, define when they apply and expire, and see their effect in the roll preview. Make stacking behavior explicit where a game uses it. |
| **26** | Custom resource tracks | Set up optional tracks such as HP, mana, stress, XP, wounds, charges, or progress. Choose a character, group, or game owner, a starting value, and any bounds or reset behavior. Pin relevant tracks in the encounter and show what changed after resolution. |
| **27** | Roll and resource history with undo | Record the check, participants, dice results, modifiers, pool losses, manual adjustments, and the GM’s outcome. Let the GM correct the last action and see the related state update. |
| **28** | One-shot pacing | Give the GM a light outline for a session under three hours. Show elapsed time, an optional target ending time, planned breaks, and required or optional scenes. Keep the display free of a countdown and leave advancement in the GM’s control. This pacing view is separate from the existing configurable live phase timers. |
| **29** | Reusable encounter setups | Save a repeatable contest setup, including roll guidance, relevant tracks, and typical modifiers. Use it as starting prep for the next encounter and edit the copy for that scene. |

## Suggested first build slice

Start with a simple contest, a named check, and ten dice per individual. Give the GM a single line to enter the number of 1s from a physical roll and show the arithmetic immediately. Add a short history and undo. Demonstrate multiple sides, one optional custom resource, no-roll resolution, pool exhaustion, and the shared-pool alternative.


## Figma mockup acceptance checks

- Add all eight approved features from 22 through 29 to the existing desktop Figma. Keep the previously approved items 15–21 and walkthroughs intact. Changes are Figma only.
- Provide a review index with clickable routes from the normal Setup, Live, and Review entry points. Make the GM’s most likely action prominent, keep their current scene visible where practical, and use the adventure notebook visual direction.
- Walk a GM through setting stakes, choosing sides, selecting a named check or choosing to resolve without a roll, reviewing dice and a temporary modifier, then confirming the result. Use examples from the sample adventure and label the configurable values so they read as game data.
- Demonstrate the first preset on two individual pools: Wren at 10 rolls 6 with two 1s, Wren falls to 8, and Ivo stays at 10. Provide a separate shared-mode example where the pool changes once for both participants. Cover a pool reaching zero, manual correction or undo, and digital and physical input paths.
- Show a condition or modifier taking effect and expiring, an optional character resource change and its history, elapsed-only pacing for a short one-shot, and saving and reusing an encounter setup without carrying current encounter state into the template.
- Share the new index, route names, saved version, tests run, and simulation limits when ready. Use sample states for digital dice, time, and persistence as needed, with native Electron behavior documented in the handoff.

# GM Notebook items 22–29 presenter review

## Initial walkthrough

- **22. Contest and battle.** Normal Live Session opens Encounters, then the GM can set stakes and choose sides. The initial matchup selection is readable. The alternate phased path loses its participants as noted below.
- **23. Named checks.** Override guidance switched Resolve to Intelligence and the digital result and journal kept the named check and override.
- **24. Dice pools.** The individual physical and digital paths both showed six rolled, two pool-owned 1s, Wren at 8, and Ivo at 10. Shared mode applied both losses once to the crew pool. The zero-pool example offered a fiction-only outcome or a deliberate replenishment to 10. The count-only presentation issue is below.
- **25. Modifiers.** The steadying-hand bonus die belonged to no pool. Its 1 removed no pool dice, and the modifier expired after confirmation. The Soaked penalty cleared at River crossing.
- **26. Resource tracks.** Character, group, and game owners each have a saved state. Wren’s pinned Stress changed from 1 to 2 only after confirming the adjustment.
- **27. History and undo.** The Stress correction restored 1 and preserved Wren’s recorded roll. The journal hub also exposed an older roll as an undo target with a misleading last-action label.
- **28. One-shot pacing.** Sample elapsed time advanced from 1 h 12 m to 1 h 32 m without moving the scene. There is no countdown, the optional ending time can be removed, and required scenes and the planned break stay visible.
- **29. Reusable setups.** Saved the ferry setup, made a copy at River crossing, edited the copy’s stakes, and saved it. The template is shown with the original stakes, and the new encounter starts without carried-over rolls, resources, or active effects.

The side-by-side pool cards and arithmetic are easy to read, and the sample checks clearly put the narrative outcome in the GM’s hands. The encounter keeps location and reference art in view. Setup, Live, and Review link into the new feature area from the existing app.

## Corrections to make and retest

1. **Preserve matchup context in resolution.** In NPC vs NPC, Oren and Mara are shown on the matchup screen (`67:1232`). Use phased battle then replaces them with Wren and Ivo vs the river (`67:1311`, `67:1388`). The alternate no-roll confirmation also reverts to generic Wren/Ivo pools (`67:2075`, `67:2142`). Keep the chosen sides and stakes visible in the phase, roll or no-roll result, and journal. Give alternate matchups a clear route to a named roll as well as a fiction-only outcome.
2. **Separate number-of-1s entry from full-face entry.** I chose Enter two 1s in the physical form (`67:2852`). The next screen displayed four additional faces and two successes as though those were entered (`67:3284`). A count-only route should calculate attrition only and leave success or the fiction outcome to the GM. Complete faces and calculated successes can still be shown for the deterministic digital sample or a clearly marked full-face entry path. Apply the distinction to the analogous physical modifier and Intelligence paths.
3. **Keep latest-action undo unambiguous.** The Rolls & resources hub explicitly shows the later Stress adjustment, but Inspect Wren’s roll → Correct last action still offers to undo the earlier roll (`67:640`, `67:4633`, `67:5151`). When coming from the timeline containing both entries, make the older roll read-only for this flow or point to the latest adjustment. Keep immediate roll undo available when the roll is the latest event. Make the preview identify exactly what will reverse.
4. **Give a GM an obvious way back to play.** The confirmed roll screen (`67:3515` and equivalents) says the GM can continue, but the actions only offer history, Stress, a zero-pool demo, and saving a template. Wire an explicit return or continue action to a state in the current scene that shows the confirmed outcome and pools. Keep demo branches secondary.

[Figma review index](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=67-424)

## Review scope clarification

The user confirmed that Figma needs clear screens, intended destinations, and usable controls. Representative static before and after states are sufficient. We will check that the examples communicate the right participants, dice effects, and next actions. Dynamic route state, dice calculations, data persistence, and undo behavior belong to the Electron build. Presenter playback can help inspect the design and does not need to reproduce the finished app.

## Final design review

Rechecked the rendered screens, example values, and intended destinations in the saved Figma revision 2432277647138755608. Items 22–29 are ready to guide implementation.

- **Preserved matchup.** Oren Vale and Mara Reed, the stakes, and the phase carry from the NPC matchup to Exchange, its named roll or fiction-only outcome, and the matching journal. The player-vs-player and player-vs-NPC entry points also have distinct resolution screens.
- **Honest dice preview.** Count-only entry calculates deductions and explicitly leaves other faces and success counts unrecorded. The digital example shows all faces. Wren at 8 and Ivo at 10 remain distinct, and the optional shared example has one pool at 8.
- **Undo and return to play.** The historical roll is clearly read-only once the Stress adjustment is later. The latest adjustment and immediate-roll examples identify what can be corrected. Continue at Ferry landing is the primary action on the roll result and leads to the same scene with its recorded outcome and pool totals.
- **Pacing.** The session view shows elapsed time, an optional ending time, required and optional scenes, and the planned break. It has no countdown. Existing play timers retain their own settings.

Figma communicates these states using sample data. Calculation, real-time behavior, storage, arbitrary input, and transactional undo are Electron implementation checks.

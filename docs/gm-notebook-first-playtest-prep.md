# GM Notebook first-playtest verification plan

**Goal.** The GM can prepare, run, recover, and review an original one-shot on the actual playtest laptop. Live play should take under three hours. This plan specifies checks for the Electron build. Run them once the relevant milestones work and attach evidence to the corresponding items in the master checklist. [Master checklist](gm-notebook-master-checklist.md) · [Technology plan](gm-notebook-technology-plan.md)

## Milestones and release gates

| Order | Build slice | Gate before proceeding |
| --- | --- | --- |
| 1 | Package, SQLite, campaign lifecycle, local art, and backup | A packaged build opens on the target OS and CPU architecture. Two campaigns stay separate. Reopen a committed run and restore a backup as a separate copy with its original resume point. |
| 2 | Prepare, run, review, and quick roll | Launch one authored adventure. Resume a paused scene. A named check or Quick roll updates the selected pool once, keeps the other owners unchanged, and can be undone without deleting history. |
| 3 | Table workflow and first-playtest scope | Validate split groups, compact live view, Characters tab, authored cues, advisory timers, scene disposition, and elapsed-only pacing. Use a fresh rehearsal copy before trying the real session. |
| 4 | Later prep and campaign tools | Add templates, random tables, branching overview, fictional time, and richer mechanics according to the master checklist. Verify the accepted workflow for each feature when it lands. |

Before packaging, confirm the GM laptop’s OS and architecture and how the build will reach it. Run Forge’s package and make steps for that target, then install or open the generated artifact as delivered. Record the build version, commit, platform, and fixture revision. For distribution on macOS, plan signing and notarization and verify the downloaded build launches normally on the receiving machine. [Electron Forge CLI](https://www.electronforge.io/cli) · [Forge macOS signing](https://www.electronforge.io/guides/code-signing/code-signing-macos)

## Original shakeout fixture

Use **The Last Beacon at Glassmere**. The GM has a two-hour-and-45-minute budget, with one planned break and one optional scene to defer. Mark elapsed time on the session view. Provide an optional individual phase countdown separately.

- **Roster:** June plays Rowan and a reserve PC named Pip. Kai plays Sable. Neri is a GM-run NPC. Group A begins at the Quay with Rowan and Neri. Group B begins in the Salt Archive with Sable. A control handoff later reassigns Rowan to Kai while preserving Rowan’s pool and history.
- **Prep:** Quay and Beacon are required. Salt Archive is optional. At the Quay the party can return Neri’s lantern. When Group B takes the authored route to Beacon and the GM records arrival, offer Neri’s key if the lantern was returned. The route preview and zoom leave the group in place. The fictional clock starts at dusk, with the inlet closing at the next authored time marker.
- **Media:** Use original local fixture PNGs for the map, Quay environment, and Neri’s portrait. Give the environment an editable description and reuse it in two scenes. Add a private prep note and a separate read-aloud cue with a pronunciation hint. Include one deliberately missing image in a copied test profile for repair.
- **Rules:** Start Rowan and Sable at 10 individual d6 each. A pool-owned 1 removes one die from that pool. Use 5–6 as configurable success faces in this fixture. Seed Rowan HP 6 of 8, Beacon Integrity 4 of 5, and an effect on a location. Enable those mechanics in Glassmere via the adventure policy and disable them in a second test adventure.
- **Isolation controls:** Create a separate shared-pool campaign with 10 dice. Keep an untouched backup of the initial fixture, plus separate copies for forced quit and corruption checks. For automated digital rolls, inject a deterministic RNG through an internal test dependency. Exercise the packaged game’s real digital roll independently.

## Automated Electron checks

Keep exact rules and persistence assertions in unit and SQLite integration tests. Use a narrow Playwright desktop smoke suite with a unique temporary app-data directory per test. Launch the packaged executable for one end-to-end smoke when supported. Playwright’s Electron support is experimental, so retain the installed-build checks below. Stub only file selection in automation. The selected file should still go through the app’s actual import/export flow. [Playwright Electron](https://playwright.dev/docs/api/class-electron)

| Check | Action | Expected |
| --- | --- | --- |
| Count-only Quick roll | Rowan rolls six physical dice with two 1s. Preview, confirm, and retry the same submitted command. | Rowan 10 → 8 once. Sable remains 10. No faces or success count appear. Journal records source, roller, owner, dice rolled, and deduction. The active group, scene, reveal and timer are unchanged. |
| Full faces and digital | Give Sable physical faces 1, 4, 6. In an independent run, use a deterministic digital roll of 1, 3, 6 from a fresh pool. Include a separate no-pool bonus die rolling 1 in another test. | Each three-die fixture leaves the owner at 9, computes one success from the configured faces, and records the exact results and source. A no-pool 1 causes no deduction. Reopening shows the original roll. |
| Manual, shared and zero | Record an explicit GM pool adjustment, a permitted refill, and a no-roll decision. Run six dice with two 1s in shared mode. In a separate individual run, roll two 1s from the last two dice. | Adjust and refill affect only their named owner. A no-roll decision changes no pool. Shared 10 → 8 once. A zero pool stays at zero and offers the configured next action. Invalid counts, excess dice, and stale confirmations leave state intact. |
| Undo and effects | After Rowan’s roll, lower HP from 6 to 5. Undo the latest action, then separately exercise immediate roll undo. Enable and remove a location effect. | HP returns to 6 while the confirmed roll and Rowan’s pool of 8 remain. Immediate roll undo restores affected pool and applicable effects together. History still shows the action and its correction. Changing the location effect leaves character values alone. |
| Close, reopen and replay | Confirm Rowan’s roll, move the marker, reveal one fact to Group A, and leave Group B on its first step. Close after Saved, reopen, then try an interrupted run on a copy. | The active group, each bookmark and location, visibility, resources, journal order and timer checkpoint match committed state. An interrupted mutation has either all or none of its effects. Replaying from prep keeps prior session history and starts fresh progress. |
| Timer and rehearsal | Use a controllable clock to pause, switch groups, revisit a reveal, reach zero on a phase countdown and reopen. Pause the real run, rehearse alternative choices and modify a resource and art reference. | Back and panel opens leave the current clock running or paused as it was. Outgoing group holds its timer. A new timer starts only under its configured rule, and expiry shows a cue while the GM chooses when to advance. The session view shows elapsed time and keeps its mode independent. Rehearsal leaves the paused real snapshot, timer, pool values and assets intact. |
| Files and recovery | Export a committed campaign with images, rename the source fixture image, restore under a new campaign identity, and open the restored active run. Try a missing image, invalid backup, and migration on disposable profiles. | Imported art lives in managed storage and remains readable. Restore carries image descriptions, references and the correct resume point. Missing art can be repaired in place. Invalid import leaves existing campaigns unchanged. Migration preserves prior data or reports a recoverable failure. |

Use stable roles and labels as selectors. Compare durable records through the normal app’s read paths or a read-only test harness. Keep native interactions and day-of usability in the walkthrough below.

## Manual installed-build walkthrough

1. **Before play.** Install/open from the final package on the GM laptop. Launch offline. Use real native file dialogs to import art, preview or print the private run sheet, and export and restore a throwaway backup. Confirm a canceled dialog returns focus without changing prep. Review the supplied fixture values through the app before touching dice.
2. **Run at table speed.** Start the real fixture from its prepared snapshot and record the actual rolls. Open the floating Characters tab, inspect Rowan, then close it using keyboard or mouse. Check that the live location, phase, next action, and timer stay understandable at the laptop’s normal scaling. Read the cue, reveal the clue to the intended group, and use Quick roll for a physical check and a digital roll through the full preview.
3. **Change direction.** Switch groups, inspect a marker without moving it, defer the optional scene, and record arrival at Beacon. Confirm the route and suggestion reflect the recorded choice. Move one marker and adjust a character HP value and a location effect. Use the elapsed view to decide when to take the break. Practice a short close/reopen during rehearsal and carry on from the expected position.
4. **Review.** End the session without deleting its active history. Compare it with original prep and find the rolls, resource changes, rule addenda, and skipped scene. Verify the private prep text stays separate from the cue and transfers only through intentional export or backup. Check reduced motion, native focus after dialogs, shortcuts while typing, timers after sleep or resume, and legibility at the laptop’s display scaling.

**Pass bar.** The artifact launches offline on the actual laptop. The GM completes prep → play → review, with live play within the one-shot budget. Confirmed changes survive reopen, and dice and undo agree with the table’s written tally. Every discrepancy affecting an active session has a reproducible record and a fix or an agreed way to complete the playtest safely.

## Acceptance checks for the new features

| Items | Verification when implemented |
| --- | --- |
| 36–38 | Quick roll and compact layout return to the same live scene and context. The run sheet shows the scene order, NPCs, house rules and optional scenes in the native print or export preview. |
| 39–40 | Reuse a campaign template with its rules, resource definitions and selected references in fresh prep. Draw, redraw and dismiss options leave the record of used complications unchanged. Confirming a draw creates a single linked event. |
| 41–43 | Reassign control of Rowan and preserve prior ownership and history. Follow a branch’s trigger and destination back to the relevant editor. Advance fictional time, see an authored event become due, and keep elapsed session pacing unchanged. |
| 45 and 47 | Read the cue with its pronunciation hint and open the current Characters list from Live. Returning preserves the phase, timer, group, and focus. GM prep remains in a clearly separate area. |
| 51–52 | Edit an asset description and verify both live references show it. Repair or replace the image while retaining its description and links. Enable, adjust and journal HP, buffs or penalties for eligible characters and locations in one adventure. Verify the other adventure omits actionable controls per its policy and leaves existing live state intact. |

Keep the acceptance checklist open until the installed app passes its workflow. Attach the build name, fixture revision, route taken, expected and actual outcomes, and relevant screenshot or log.

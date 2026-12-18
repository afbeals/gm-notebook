# GM Notebook items 15–21 presenter review

## Initial walkthrough

- **15. Catch me up** showed the right group, reveal, last action, discovery, and next beat on both sides of a switch. Reminders survived switching away and back. A timer that was running with 30 seconds left returned as Held while away with the same 30 seconds.
- **16. Rehearse an adventure** showed the paid ferry and lantern consequence as different sample branches. Both displayed temporary progress, and exiting returned to the same Setup screen. The saved live checkpoint still showed the Lanterns at the ferry, reveal 2 of 2, with Rescue Nell recorded.
- **17. Check the adventure** showed all three findings. Repairing the watchtower image and rechecking cleared only the art issue. Continue for now returned to Setup.
- **18. Keyboard shortcuts** opened the shortcut menu and quick note by click. P opened the session pause in one verified route. On the standard presenter, pressing N from Scouts Approach advanced to Inspect the arch. The shortcut issue below needs a presenter retest.
- **19. Spotlight** showed the active and previous groups and displayed Wren’s waiting marker after marking it. Clear has a configured state change.
- **20. Timer** passed manual Start, pause, resume, reset, and the visual expiry cue without advancing play. In the regular workflow, a Game Settings default of Automatic and 30 seconds started both Wren’s phase and Ivo’s participant turn at 30, running. The Elapsed override applied to the next phase and counted from 0 to 15. A timer paused before session pause remained paused on session resume.
- **21. Phase navigation** passed Reveal clue → Next phase → Next participant. From the reply phase at 15 seconds, Back showed Ivo’s reading step while retaining the active reply phase and live clock. Return to the reply phase still showed 15 seconds. The end-of-path issue below needs correction.

The map and recognizable group markers give the GM a fixed point of reference. The reading label, active phase, forward action, and clock are visible together. The repair and rehearsal UI make the distinction between prep and temporary play clear.

## Fixes to make and independently retest

1. **Reply phase has a dead forward path.** Watch for a reply (`50:1248`) says Step 1 of 2 and displays Choose what comes next, with no action or second step. Wire a second step with a clear forward button, preserving the existing phase and clock as another reading step. If the sample phase truly ends here, use an accurate count and a clear end state with a valid next action.
2. **Prototype shortcut conflict.** Standard Figma presenter pressing N advances from Approach (`50:436`) to Inspect the arch (`50:639`) instead of opening a note. K and slash did not open their overlays in my initial keyboard pass. Provide a documented working presenter route with a non-conflicting key where possible. Make command rows in the shortcut overlay actionable so each action is testable by click. Retain the native Electron shortcut and focus behavior as a handoff requirement.
3. **Switching groups costs an extra dialog every time.** Normal switch or map selection opens Leave a reminder even when the GM only wants to move the spotlight. Give the active screen an explicit optional reminder path and a one-action switch. Preserve the outgoing group clock and note in both paths. In the saved ferry example, the Lanterns have already rescued Nell, so the preset note to look for her by the reeds contradicts the recorded story. Use a reminder that fits either state, or branch it by outcome.
4. **Avoid a surprise timer default reset in review.** Game Settings works on the normal product route, but Open example silently changes Automatic and 30 seconds back to Manual and 45. Either preserve game-level defaults when opening an example or make sample reset explicit and provide a test path from Settings to a timed step.
5. **Make the two pause controls easy to distinguish.** The session button and running timer both say Pause. Use a distinct timer label or accessible name and keep the prototype-only clock visually separate from normal controls.

[Figma feature index](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=50-2049) · [Prototype handoff](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=50-2101)

## Retest after corrections

I walked the revised presenter and reviewed the updated desktop frames. The active group, reading step, phase, and large timer are legible together. Test clock is labeled as a prototype control and sits away from the GM’s timer actions.

- **Phase navigation passed.** Watch for a reply now advances to Step 2 of 2. Finish reading marks the step read. The clock remains on the same phase. Reading Wren’s earlier step and returning to Ivo preserved the countdown at 15 seconds.
- **Timer defaults and pause passed.** Starting from the review index, I set Automatic and 30 seconds in Game Settings, reopened the example, and saw both the phase and next participant start running at 30 seconds. Pause timer and Pause session have separate labels and actions. The expiry cue leaves the phase in place.
- **Group switch and spotlight passed.** From Step 2, I saved a reminder without leaving, switched to the Lanterns in one click, marked and cleared Wren’s waiting state, and returned to the Scouts. Their completed step, reminder, and held timer were preserved. The saved ferry reminder uses the current story context.
- **Shortcut commands passed by click.** Quick note, pinned rules, and session pause opened from the shortcut menu and returned to the same scene. The editing session reported G opening the menu in Chrome. My browser automation did not consistently reproduce the keypress, so native key handling and focus should be tested in Electron.
- **Prep and rehearsal passed.** Repair cleared one preflight issue and left the others. I exercised both rehearsal branches and returned to Setup, with the real session checkpoint kept separate.

Items 15–21 are ready for the Electron POC. Figma advances the example clock in sample increments. Real time, durable data, and native keyboard focus remain implementation checks.

[Figma presenter](https://www.figma.com/proto/0sYMVfxNKvwOgXBaD6Uyyb?node-id=50-2049&starting-point-node-id=50%3A2049&scaling=scale-down)

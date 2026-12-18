# GM Notebook Figma addendum

Add items 15–21 to the existing desktop Figma prototype. The GM is the sole user. Use the original brief and its existing design foundations. Preserve the current campaign create and resume flows, the prepared adventure walkthrough, story state, and the notebook tone. The Flooded Crossing and Bramble Reach are samples. A GM can name and configure their own content.

## Features and acceptance checks

| Item | Design and prototype behavior |
| --- | --- |
| **15. Catch me up** | When switching to a paused group, show its last action, relevant discovery, and unfinished next beat. Let the GM leave a short reminder when switching away. Demonstrate switching between two groups and seeing the right reminder and reveal progress for each. Keep the current scene visible. |
| **16. Rehearse an adventure** | From Adventure Setup, launch a clearly identified rehearsal using temporary progress. Let the GM try an outcome and see its later consequence, then exit and return to setup. Demonstrate that the real run's saved location, choice, and reveal remain as they were. |
| **17. Check the adventure** | Provide a preflight check from Setup or Prepare Session. Show actionable findings for missing art, a map pin with no scene, or a consequence with a missing target. Wire at least one issue to its editor and show the check update after the repair. Let the GM continue when they decide the remaining gaps can wait. |
| **18. Keyboard shortcuts** | Add an in-context shortcut menu for common live actions such as reveal or next step, quick note, rule or reference lookup, and pause. Show key hints by the corresponding controls where useful. Support representative key interactions in Figma where practical and annotate Electron behavior for focus, text entry, and reserved shortcuts. |
| **19. Spotlight tracking** | Show when each group last had the GM's attention. Let the GM mark an individual participant as waiting to finish something and clear that marker. Keep the design lightweight and use text or icons with color. |
| **20. Configurable timer** | Design a game-level default for manual or automatic start, with a scene or phase override and elapsed versus countdown options. In manual mode, entering a timed step leaves the timer ready until Start. In automatic mode, entering a new timed phase or explicitly starting the next participant's turn starts it. Opening notes or going back to read a prior step leaves it alone. Show start, running, pause, resume, reset, and a countdown-end cue. Time expiry leaves the GM in control of advancement. Switching away from a group holds its elapsed time, and returning preserves it. Make session pause behavior clear. |
| **21. Step and phase navigation** | Put predictable Back, step position, and a context-specific forward action together in Live Session. Use labels appropriate to GM-authored content, such as Reveal clue, Next participant, and Next phase. Back lets the GM reread an earlier step without undoing a reveal, a choice, or timer history. Re-entering an already-started step should not trigger a fresh timer. Preserve the group, phase, and recorded context. |

## Review walkthrough

Start in Adventure Setup, run the preflight check, fix one issue, and rehearse a branch. Return to regular play and demonstrate that rehearsal did not change its state. In Live Session, split or switch groups, leave a reminder, mark a participant as waiting, and use the shortcut menu. Demonstrate a manual timer, an automatic participant or phase timer, and an expiry cue. Go back, go forward, pause, switch groups, and return. Check that the current group, phase, recorded outcomes, and timer remain understandable throughout.

Link all seven additions from a single Figma review index and connect them from their normal product entry points. Provide a short list of the specific presenter routes tested and any prototype simulations. Use representative variable-driven timer states where Figma cannot model a reliable real-time clock. Mark the elapsed-time source, durability, native shortcuts, and isolated rehearsal storage as Electron behavior.

Send the reviewer the updated Figma index and the primary route for each feature when ready. Do not change app code as part of this pass.

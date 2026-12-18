# GM Notebook implementation kickoff

## What we are building

A private, offline Electron notebook for a GM to prepare, run, resume, and review a tabletop adventure. Use the [master checklist](gm-notebook-master-checklist.md) for feature scope, completion criteria, and Figma references for visible states and intended actions.

Start with the original under-three-hour one-shot. Each individual has 10 dice. A 1 removes a die from the pool that owns it. Shared pools are an alternate configuration. Pacing shows elapsed time. Phase timers remain separately configurable. Dice size, success conditions, and recovery rules are game data. The deterministic fixture uses d6 and sample success faces for testing.

## Start here

| Slice | Implement | Acceptance gate |
| --- | --- | --- |
| **1. Packaged local foundation** | Scaffold a standalone Electron Forge project. Set up typed IPC, a React/TypeScript shell, the SQLite adapter and first migration, a managed campaign folder, and basic asset import. Create, save, reopen, and export or restore a campaign. | Run the packaged app on a target machine. Create two separate campaigns, add one image and description, reopen it offline, and restore a backup as a distinct copy. Verify both the original and restored content. |
| **2. First playable scene** | Add a blank adventure, one scene with a reveal, an authored rule, roster/pool owners, live session state, and the journal. Run a named check and Quick roll using one shared roll command. Show the exact owner and deduction before confirmation. | With Wren and Ivo at 10, record six physical dice and two 1s. Wren becomes 8, Ivo stays at 10, and unknown faces and success stay unrecorded. Close and reopen the active scene, then undo the latest action. Verify a shared pool drops once and a zero pool remains stable. |
| **3. Table rehearsal** | Add Characters, compact live layout, read-aloud cues, split-party context, live timers, elapsed-only pacing, and the smallest map workflow for the one-shot. Use the fixture before expanding. | Work through prep, rehearsal, live play, and review on the GM laptop. Check that rehearsal, map inspection, reading cues, and opening panels preserve the real scene, location, and timer. |
| **4. Expand by checklist** | Fill out mechanics policies, detailed map regions and routes, interactive image hotspots, story branches, fictional time, templates, random tables, and remaining content and review features. | Verify and check off each workflow in the packaged app as it lands. |

## Implementation handoff

- [Technology plan](gm-notebook-technology-plan.md) covers the proposed stack, packaging, map rendering, and local security.
- [Data and command plan](gm-notebook-data-implementation-prep.md) covers schema, ownership, snapshots, transactions, and undo.
- [UI implementation plan](gm-notebook-ui-implementation-prep.md) covers screen boundaries, live panels, keyboard and focus, and map interactions.
- [First-playtest verification plan](gm-notebook-first-playtest-prep.md) supplies the original Glassmere fixture, expected outcomes, and manual and automated gates.
- [Final Figma addendum](gm-notebook-build-readiness-addendum.md) defines items 36–43, 45, 47, 51, and 52.
- [Figma design foundations](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=83-448) and the [Design foundations audit and final design review](gm-notebook-design-foundations-review.md) specify how the design extends across standard live and compact layouts, prep, maps, settings, and print.

## Decisions at the start of the build

- Choose the standalone project location and the first desktop packaging target. Confirm the GM laptop’s OS, CPU architecture, and distribution method before producing the playtest package.
- Prove bundled SQLite works in the packaged app before committing feature storage to it.
- Assign the dice pool explicitly in the first slice. Confirm the table rule for automatic ownership when one person controls multiple characters before adding automatic allocation.
- Use the master checklist to track the app. Attach implementation and test evidence as each feature passes.

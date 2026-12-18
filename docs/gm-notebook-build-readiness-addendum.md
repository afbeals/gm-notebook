# GM Notebook final design additions before implementation

Add the retained items below to the existing GM Notebook Figma draft. Use the master checklist as the approved build scope. Keep the existing GM-only navigation, visual style, and normal routes. The designs should communicate what the GM sees, which actions are available, where they lead, and the resulting states. Presenter can use sample states for the app’s real logic.

The first playtest remains an original Paragon-style one-shot that targets under three hours. Each individual starts with 10 dice, each 1 on a pool die removes one die from its owning pool, and shared pools stay available as an alternative. One-shot pacing stays elapsed-only. The live phase timers remain independently configurable.

| Item | Figma design coverage |
| --- | --- |
| **36. Quick roll** | From Live Session, open a compact roll panel that keeps the scene visible. Choose a participant, enter dice rolled and number of 1s, preview the owner and deduction, and confirm. Show a first-game example of Wren rolling six with two 1s, Wren 10 to 8 and Ivo unchanged at 10. Count-only entry leaves other faces and successes unrecorded. Provide the return-to-scene and journal outcomes. |
| **37. Compact live view** | Show a smaller-laptop layout with the active scene, participant, pool, and next action at a glance. Let the GM expand map or reference views and return to the same phase. |
| **38. Private run sheet** | From Setup, preview a GM-only printable summary with scene order, key NPCs, house rules, and optional scenes. Show print or export as a native handoff and keep active session progress separate. |
| **39. Campaign templates** | Show saving and starting a reusable setup with game rules, dice settings, resource definitions, and prep structure. Show a new campaign with fresh session history and manageable asset references. |
| **40. GM-authored random tables** | Show an editor for adding entries and a live draw. A sample complication or rumor can be used, redrawn, or dismissed. Record the chosen entry when used. |
| **41. Player and character roster** | Manage players, characters, and their associations. Support one player with multiple characters and a handoff of control. Show which character or participant owns each pool and resource so assigning control leaves ownership and past history clear. |
| **42. Branching story overview** | Open a prep diagram or outline of scenes and choice-dependent links. Inspect a branch, see its trigger and destination, and jump to the relevant editor. Make the view readable without depending on a single complex diagram. |
| **43. In-world time** | Show a configurable fictional time marker separate from elapsed session pacing and phase timers. A GM action advances or corrects it. Show an authored event or condition becoming due and let the GM decide what to apply. |
| **45. Private read-aloud cues** | Show a readable GM-only cue with room for what to say, optional pronunciation hints, and a clear route back to the scene. Give GM-only prep notes their own visibly marked area. Use the asset descriptions below for context when a cue has a reference. |
| **47. Floating Characters tab** | Keep a slim labeled Characters tab visible in Live Session. Clicking it opens the current character list without leaving the scene or interrupting the active timer. Show players/PCs and relevant NPCs or enemies with quick access to their profile. Keep a way to see the full roster. Use the existing Characters library for full authoring. |
| **51. Asset descriptions** | Give assets such as scene art, environments, NPC or enemy portraits, and maps an editable description. Show it in the preview and the relevant live reference. Keep the description on the asset, with reuse across scenes, and keep associated character or location notes identifiable. |
| **52. Configurable mechanic controls by game or adventure** | Show defaults at game level and an adventure override for which named resources and effects are available for characters, enemies, and locations. Use HP as one resource example, along with a buff and a penalty. Show an enabled control on a character or location and a preview/confirm live adjustment that records the owner and change. Include a lightweight example with these controls disabled or hidden. Keep descriptions and mechanics separate so sharing an asset leaves owners and values clear. |

Items left out of the approved build checklist are 44 named checkpoints, 46 import prep from Markdown, 48 custom house-rule action buttons, 49 batch updates, and 50 session journal export.

## Final design review

- Link a concise review index and the relevant normal Setup, Live, Characters, Assets, and Settings entry points.
- Verify that the quick roll and floating Characters tab leave the GM where they were, that the count-only result is coherent, and that configured resources and effects have an identifiable owner and explicit confirmation.
- Show a reusable campaign and the existing replay as distinct workflows. A fresh setup has fresh live progress.
- Keep read-aloud and asset descriptions legible without burying the main live action. Show authored, shared, and hidden information with labels.
- Preserve the established features and existing examples. Share the saved revision, review index, main destinations, and implementation handoff notes.

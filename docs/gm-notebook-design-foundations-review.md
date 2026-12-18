# GM Notebook design foundations review request

Extend and audit the existing Figma design foundations. Keep the private, casual adventure notebook look and the existing warm prep/review and calmer live treatments. The goal is a reliable visual and interaction spec for the implementation checklist, including the latest Figma additions. Use values and representative examples with a coverage index so a builder can find what to apply.

## Coverage

- **Color roles.** Document backgrounds, surfaces, borders, default and muted text, action accents, focus, selected, active and paused states, warning, error, success, disabled, and any map marker, route, condition, or resource colors. Show a visual cue or label where color conveys state. Keep game accent choices distinct from semantic states.
- **Typography and copy.** Document typeface choices, sizes, weights, line heights, and representative roles for page titles, headings, body, metadata, buttons, numeric pools, timers, map labels, and print. Specify long text, truncation and wrapping examples, label tone, and clear action/state wording.
- **Sizing and spacing.** Document the spacing scale, radii, borders, focus treatment, control and target sizes, layout columns, panel dimensions, and responsive constraints. Cover standard desktop, compact laptop, floating Characters panel, map, settings tables, and print.
- **Interaction states.** Include normal, hover, pressed, focus, selected, disabled, empty, invalid/error, pending, and saved states where applicable. Clarify which elements navigate, inspect, edit, or confirm.
- **Animation and movement.** Specify durations, easing and start/end states for scene reveals, panel opens, group switch, map pan and zoom, and marker move or recorded arrival. Focus or inspecting a marker keeps positions unchanged. Movement and arrival update markers only after confirmation. Address timer and dice state updates, and show the reduced-motion treatment with equivalent static cues.
- **Audit representative screens across the full app.** Cover Library and templates, Prep and roster, NPC/Enemies and Assets, maps, Live and compact layout, Characters and other overlays, encounters/dice/resources, rules, timers and pacing, Review, settings, and print. Align inconsistent UI styles or document intentional differences. Link each family to the applicable tokens and interaction examples.

Keep the reviewed screens usable as a design reference. Representative static states and motion specifications are sufficient. Share the updated foundations link, component and motion references, and any deliberate exceptions.

## Findings from the final addition screens

- **Compact access.** At compact live entry `79:725`, the GM can expand map or references, but there is no visible Characters entry or Quick roll. Keep the floating Characters affordance or a compact equivalent and a direct Quick roll action available in this layout. The intended return should keep the compact workspace, phase and any draft. A static return state or handoff note is sufficient.
- **Mechanics configuration.** Game resource cards `79:1336` and adventure override `79:5662` show enabled or lightweight sample states, but do not show how the GM chooses individual HP, buffs, or penalties for each owner class. Add a representative configuration UI showing game defaults and adventure inherit/override, with which controls can be shown or adjusted for characters, enemies and places. Existing adjustment and journal examples are good.
- **Screen context and sample imagery.** The asset descriptions gallery and game-default mechanics screen show Adventure Setup selected in their sidebar. Highlight Assets and Game Settings respectively. The River scavenger asset is described as an enemy portrait while showing the Watchtower landscape. Use an identifiable placeholder or appropriate portrait so the asset example reads correctly.
- **Campaign context sample.** In the copy-from-template review, check that the Alderbank Reach result and preparation frames identify Alderbank as the active campaign in their shell and footer. References to Willowreach can identify the source template or media library when labeled as such.

## Review results

- The [Figma design foundations](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=83-448) index covers 16 screen families. It links semantic color roles, type and copy rules, control sizing, spacing and layout, component states, and motion and reduced-motion behavior. The motion spec covers scene reveals, panel and group transitions, map focus and confirmed movement, dice feedback, and timers.
- Seven sampled foreground/background pairs met their stated text or focus contrast targets. Verify the full set, keyboard focus, resizing, and movement preferences in the packaged app.
- Compact Live shows direct Quick Roll and Characters actions. Reviewed the count-only roll draft and the Characters states before and after a roll. The frames retain the scene, phase, and running timer while displaying the correct individual pool.
- Game defaults and adventure overrides show separate Show and GM adjust controls for characters, enemies, and locations, with inherited and adventure-specific examples. The asset gallery highlights Assets and shows a distinct enemy portrait. The default mechanics screen highlights Game Settings.
- Reviewed the sample states and intended destinations for the final additions in the [build-readiness review index](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=79-424). The implementation checklist holds the packaged-app workflow tests.
- Verified the final campaign template frames in saved Figma revision `2432285231504160428`. The new campaign sidebar and footer identify Alderbank Reach and Lower Willow, and references to Willowreach identify the source campaign’s assets or session history. The editor also confirmed the direct compact routes before and after a roll.

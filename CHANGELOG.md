# Changelog

## Unreleased

- Keep navigation, creator file import, Homebrew editors, and admin user actions reachable on small screens.

- Refresh the feature guide screenshots and add guides for Homebrew, loresheets, notes, dice settings, and the quick navigator.

- Make dice modifier rows clickable across their full width, fix the 3D dice context menu, and move Sort dice and Remove dice next to the roll controls.

- Restore custom notes for discipline powers, merits, and flaws in every sheet mode.

- Show coterie dossiers side by side when space allows, simplify creator and homebrew controls, speed up sheet mode switches, and keep legacy dice visible in the roller.

- Add character downloads and VTT exports to the quick navigator, make loresheet tiers clickable, and soften accents across the creator and sheet.

- Resume unfinished Attribute picks after a reload, recalculate starting XP when generation changes, and preserve learned powers, rituals, and ceremonies when revisiting creator choices.

- Restore Progeny’s gothic redesign with quieter shared controls, a scannable clan catalog, a character sheet that uses the chosen clan color for key details, and a compact account roster.
- Bring back the red ankh and clan cards, add a clan-colored glow to the sheet, flatten pip and Hunger markers, show available XP first, and move Sign Out to the right on the account page.
- Simplify the start page actions, keep the creator dossier visible on laptops, and soften player name tags and clan accents in coteries.
- Add a quick navigator (Ctrl+K / ⌘K) for jumping to pages, coteries and homebrew collections, right-click menus on characters, coteries and homebrew lists, and drag-and-drop or paste for JSON and image uploads.
- Add a Reset to default button to the 3D dice throw settings.
- Angle sorted dice faces slightly toward the camera so every die in the grid reads evenly, without the bright environment flare that rolled dice keep.
- Open the dice roller without rerendering the whole sheet, and prepare WebGL in idle time after the controls paint. Keep sorting manual after rerolls, and allow Sort dice to finish and arrange an active roll immediately.
- Highlight dice selected for rerolls with a red glow. The dice context menu can sort results into an upright, readable grid, remove all dice, or reroll the selection for one willpower.
- Show outcome captions on 3D dice, use Default/Crystal style names, swap Crystal die colors while preserving their symbols, and allow desktop dice above the roller controls.
- Fill the mobile description editor’s available height and keep its controls above the safe area, removing unused space at the bottom.
- Add subtle undo and redo controls for recent description edits, grouping nearby keystrokes and keeping history when the description modal closes.
- Show a compact description and appearance preview below Predator Type in the sheet’s top grid, with a mobile-friendly modal to read and edit the full text.
- Add opt-in 3D vampire dice with adjustable throws, landed-face results and willpower rerolls, while keeping the standard roller for users outside the feature flag.
- Stop the Merits and Flaws creator step from repeatedly saving unchanged selections and freezing the page.
- Give the recovered-draft dialog more room and pad its title and content for readability.
- Apply shared modal spacing correctly on mobile and avoid analytics initialization errors when analytics is not configured.
- Prevent stale character saves from overwriting newer cloud changes and resume autosaving restored offline drafts.
- Repair live character connections with authenticated, validated and revision-protected updates.
- Preserve Unicode text across all JSON import flows.
- Keep delayed edits attached to their original character and offer downloads for interrupted or conflicting drafts from the sheet menu.

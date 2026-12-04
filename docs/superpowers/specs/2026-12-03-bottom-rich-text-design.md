# Bottom Rich Text Design

## Intent

Allow Yumi to select part of the text in the two bottom monthly fields, “待办” and “完结”, and apply bold or a text color without changing the other note fields. The editors should open at a comfortably tall size without manual resizing.

## Scope

- Replace only `globalTodo` and `globalDone` with rich-text editing areas.
- Add a small, always-visible toolbar above each area with a bold control and native color picker.
- Give both editors a default height of about 500px and remove manual resize handles.
- Keep existing line breaks and plain-text content on first load.
- Save formatted HTML under the existing local-storage keys so export/import continues to include the data.
- Do not add a third-party editor or change weekly notes, daily notes, tasks, navigation, or page layout beyond the two toolbars and taller editors.

## Behavior

- A selection inside one editor can be made bold or assigned the chosen color.
- With a collapsed selection, the chosen format applies to subsequently typed text using the browser's editing command behavior.
- Toolbar interaction must preserve the editor selection.
- Existing stored plain text is escaped and converted to HTML line breaks on first load; already formatted content is loaded as rich text.
- Only a small allowlist of formatting is persisted: line breaks, block line containers, bold text, and text-color spans. Scripts, event handlers, links, images, and unsupported markup are removed.
- Empty editors display their existing placeholder text and persist as an empty string.
- Both editors are about 500px tall on every load; users do not need to drag a resize handle.

## Approaches

1. Selected: native `contenteditable` editors with visible toolbars. This keeps the single-file app and avoids dependencies while making the controls easy to find.
2. Rejected: a selection popover. It is visually lighter but less reliable on touch devices and easier to dismiss accidentally.
3. Rejected: a third-party rich-text editor. It adds unnecessary size and complexity for two formatting actions.


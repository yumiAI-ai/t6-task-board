# Bottom Rich Text Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add partial-text bold and color formatting to only the bottom “待办” and “完结” fields, with a persistent default height of about 500px.

**Architecture:** Keep the existing single-file application. Replace the two target textareas with dependency-free `contenteditable` regions, add a small toolbar per region, and sanitize persisted HTML through focused helper functions while keeping the current storage keys and backup flow.

**Tech Stack:** HTML, CSS, browser DOM APIs, localStorage, Node.js built-in test runner

**Spec:** `docs/superpowers/specs/2026-12-03-bottom-rich-text-design.md`

## Global Constraints

- Only `globalTodo` and `globalDone` become rich-text editors.
- Support only bold and text color; do not add other formatting.
- Both editors default to about 500px tall and have no resize handle.
- Add no third-party dependency.
- Preserve the existing storage keys and backup format.
- Do not change weekly or daily note behavior.

## Review Focus

- Existing plain text containing `<`, `>`, `&`, quotes, and line breaks must migrate without becoming executable markup.
- Clicking a toolbar control after selecting text must not lose the selection.
- Pasted unsupported HTML must be reduced to the supported formatting allowlist before storage.
- Clearing all content must restore the placeholder and store an empty string.
- Importing an old backup containing plain text must still display the original text correctly.

---

### Task 1: Rich-text contract and persistence helpers

**Files:**
- Create: `tests/rich-text.test.mjs`
- Modify: `index.html`

**Interfaces:**
- Produces: `looksLikeRichText(value) -> boolean`, `plainTextToHtml(value) -> string`, `sanitizeRichText(value) -> string`, `loadRichEditor(editor, storageKey)`, and `saveRichEditor(editor, storageKey)`.

- [ ] **Step 1: Write the failing tests**

Add browser-behavior tests using a dependency-free fake editor DOM that assert plain-text escaping/line-break conversion, supported bold/color preservation, unsupported element and attribute removal, empty-content normalization, and a persistent editor height of about 500px. Assert that only the two bottom fields become `contenteditable` and retain the existing IDs and storage keys.

- [ ] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/rich-text.test.mjs`

Expected: FAIL because the rich-text helpers and editor markup do not exist.

- [ ] **Step 3: Implement the minimal editor markup and helper functions**

In `index.html`, replace only the two bottom textareas with labelled editor groups containing a toolbar and `contenteditable` region. Implement the five helper functions using DOM parsing and an explicit allowlist for `BR`, `DIV`, `P`, `B`, `STRONG`, and color-only `SPAN` output. Style the two regions at `min-height:500px` with no resize handle.

- [ ] **Step 4: Run the focused test and verify GREEN**

Run: `node --test tests/rich-text.test.mjs`

Expected: all rich-text tests PASS.

- [ ] **Step 5: Commit**

Run: `git add index.html tests/rich-text.test.mjs docs/superpowers && git commit -m "feat: add rich text monthly notes"`

### Task 2: Formatting controls and browser verification

**Files:**
- Modify: `index.html`
- Test: `tests/rich-text.test.mjs`

**Interfaces:**
- Consumes: Task 1 persistence helpers and editor elements.
- Produces: `rememberSelection(editor)`, `restoreSelection(editor)`, and toolbar bindings for bold and color.

- [ ] **Step 1: Extend the failing test**

Assert that each toolbar is linked to exactly one editor, exposes one bold button and one native color input, preserves selection on toolbar pointer interaction, saves sanitized editor input, and does not attach formatting controls to weekly or daily notes.

- [ ] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/rich-text.test.mjs`

Expected: FAIL because toolbar bindings and selection preservation are not implemented.

- [ ] **Step 3: Implement formatting behavior**

Bind each toolbar to its editor. Track an in-editor `Range`, restore it before running bold or foreground-color commands, save sanitized HTML on input/blur, and preserve the current compact visual style.

- [ ] **Step 4: Run all automated checks**

Run: `node --test tests/rich-text.test.mjs`

Expected: PASS with no warnings or errors.

- [ ] **Step 5: Verify in a real browser**

Check both editors: default 500px height, migrate existing text, select a substring, apply bold, apply a color, type with a collapsed selection, refresh, clear, export backup, and confirm weekly/daily fields are unchanged.

- [ ] **Step 6: Commit**

Run: `git add index.html tests/rich-text.test.mjs && git commit -m "test: verify monthly rich text controls"`


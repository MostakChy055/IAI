# Technical details

## Architecture

Form Filler is a Manifest V3 Chromium extension with no build step or runtime dependencies. The popup coordinates user actions, `scanner.js` reads and fills controls in the active page, and `common.js` supplies the profile schema and matching logic. Profile fields and site-specific mappings are stored in `chrome.storage.local`.

The extension injects the scanner into the active tab when the user requests a scan, answer capture, or responsibility extraction. Form scans enumerate page frames and attempt to scan each accessible frame. If cross-origin HTTPS frames need permission, the popup lists their hosts and offers an access request; results can still be used when access is denied. These operations work locally and do not call an AI service. Optional screenshot import and draft generation are separate workflows that can send user-reviewed content to a configured provider.

## Form extraction

`scanner.js` queries the current document for `input`, `textarea`, and `select` elements. It filters the results before presenting them: controls must have a rendered rectangle, be enabled and writable, and must not have an excluded type or sensitive-looking label, name, autocomplete value, or placeholder. The exclusion is heuristic, not a guarantee that all sensitive data will be identified. CSS properties such as opacity are not explicitly checked.

For each supported control, the scanner collects its value, type, name or ID, placeholder, autocomplete attribute, and a label. Label lookup prefers associated HTML labels, then `aria-label`, text referenced by `aria-labelledby`, placeholder, name, and ID. It also looks for context in a surrounding fieldset legend or section heading. Select controls include their option values and text in the scan result.

| Page control | Current handling |
| --- | --- |
| Text-like inputs and textareas | Read the control's current `value`; supported values can be saved or filled. Other non-excluded input types are also scanned, although a browser may reject an incompatible value when filling. |
| Select dropdowns | Read the selected option's displayed text when the select has a nonempty value. Filling searches for a case-insensitive exact match against an option's value or displayed text. Multiple selections are not captured as a list. |
| Checkboxes and radio buttons | Excluded; their checked state is not extracted or filled. |
| Buttons, submit and reset inputs | Excluded; the extension does not click or submit them. A `<button>` element is not in the scanner's query. |
| File, hidden, password, image, color, and range inputs | Excluded. Labels and other metadata are also checked for common password, one-time-code, payment-card and CAPTCHA terms. |
| Iframes | The popup scans accessible frames separately. Cross-origin HTTPS frames may require optional host permission; restricted or inaccessible frames may need manual entry. |
| Custom controls, contenteditable elements, and shadow DOM | Not generally traversed by the current scanner; they may need manual entry. |

A scan reports controls in document order with an index and identifies the frame document containing them. Filling targets that same document, so navigating or replacing a frame requires a new scan. At fill time, the scanner rebuilds the eligible control list and checks the indexed element's label, name, and type against the earlier signature. If they differ, it asks for a new scan. This reduces the chance of filling a changed form but is not a unique identity check; identical fields can still be ambiguous. Existing answers are preserved unless the user selects the overwrite option. Filling uses the native value setter and dispatches bubbling `input` and `change` events so that many framework-managed forms can observe the change; compatibility is not guaranteed.

## Saving answers from a filled form

The **Save filled answers** action runs the same scanner and retains entries with a nonempty, non-whitespace value. The popup presents each value for editing and offers Skip, a new profile field, or an existing destination. It first suggests a saved site mapping if available, then a matching profile field, and otherwise suggests creating a field. Empty profile fields are eligible for matching in this workflow.

On save, the extension reloads the current profile, checks that selected values are nonempty, prevents multiple captured answers targeting the same existing field, and prevents creating a field with the same normalized label as an existing field. New keys are derived from normalized labels and receive a numeric suffix if needed. All changes are assembled before the profile is written. Existing destinations are updated when selected, so the user should review them before saving. The save workflow does not detect every concurrent profile edit or semantic duplicate.

## Matching form fields

`matchField` normalizes text by lowercasing it, removing apostrophes and punctuation, and collapsing whitespace while retaining Unicode letters and numbers. It compares the question's label and surrounding metadata with each profile field's label, key, and comma-separated aliases. Exact label matches score above whole-phrase matches elsewhere; longer matching aliases receive a higher score. Tied top scores return no match. Additional rules require the corresponding education level for SSC/HSC/BSc fields and avoid matching a Bangla name to the English name field.

For normal filling, only profile fields with values are candidates. A remembered mapping is scoped to the page origin and a key containing the field's label, context, name, and type. Suggestions are heuristics and are displayed for user review; they do not establish that two fields represent the same fact.

## Job responsibilities

The separate **Job responsibilities** action searches visible heading elements and bold text for a small set of English responsibility-heading patterns, such as “Responsibilities” or “Key Responsibilities”. Starting at the heading's container, it collects the visible text of following sibling elements until it encounters a heading element or a sibling containing one. Lists are handled as ordinary sibling content through `innerText`; the feature does not interpret individual list items or preserve HTML formatting. The result is placed in an editable text area and copied only when the user presses **Copy responsibilities**.

This is a lightweight structural heuristic. It can miss headings with other wording, inline layouts, content in frames or shadow roots, and can include unrelated text if a section has no recognized ending heading. It does not use AI or summarize the job posting.

## Efficiency choices and limits

- **On demand:** DOM scanning runs after a user action instead of continuously observing every page or running on a timer.
- **Targeted DOM queries:** Form scanning starts with native form controls rather than reading all page text. Responsibility extraction searches candidate headings first and then walks nearby siblings.
- **Local matching:** Field matching uses string normalization and scoring in the browser, with no network round trip or model inference.
- **Scoped output:** Answer capture only renders filled supported controls; responsibility extraction stops at a recognized heading boundary.
- **Batch persistence:** Reviewed answer changes are accumulated and stored in one profile write rather than a write per field.
- **Limited page access:** The extension uses `activeTab` and injects on request rather than registering an always-running content script across sites. The `webNavigation` permission identifies frames; access to additional HTTPS origins is requested separately.

These are design choices, not measured performance guarantees. The scanner describes eligible elements more than once during a scan and fill, and matching compares each question with profile fields and aliases. Large forms or profiles can therefore take longer; no benchmark or performance target is currently provided.

## Optional screenshot import

Screenshot import uses a separate flow in `image-import.js`. It validates image type and size, allows the user to crop, and scales the crop to at most 1600 pixels on its longest side before a reviewed request is sent to a configured vision provider. The request includes profile keys, labels, and aliases but not stored profile values. Returned proposals are validated, capped at 100, and require review before saving. Image extraction depends on the provider and can miss or misread information.

## Verification

The existing `tests/matching.test.js` covers name matching, education context, custom aliases, and exclusion of blank profile values. Run it with `node tests/matching.test.js`. The repository does not currently contain automated browser integration tests for scanning, saving, filling, or responsibility extraction; those workflows should also be checked on representative pages.

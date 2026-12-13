# How Form Filler works

This guide starts with the browser concepts behind the extension, then explains how this particular project scans and fills forms. Examples use simplified HTML.

## 1. What is a browser extension?

A browser extension is a small program that adds features to a browser. It can have its own interface and, with permission, interact with web pages.

Form Filler is made of ordinary files: HTML for its screens, CSS for appearance, and JavaScript for behavior. The browser loads these files as an extension.

The main pieces are:

- **`manifest.json`** describes the extension to the browser: its name, version, permissions, popup, and settings page.
- **`popup.html` and `popup.js`** provide the interface opened from the extension button. The popup asks the browser to scan or fill a page.
- **`scanner.js`** runs in a page frame when requested and reads or changes supported form fields.
- **`options.html` and `options.js`** provide the profile settings screen.
- **`common.js`** defines default profile fields and the rules for matching form questions to them.
- **`chrome.storage.local`** stores the profile and mappings in the browser profile on that device. This is browser-provided storage; it is not encrypted by this extension or automatically synced between devices.

### Where does the code run?

The popup and settings are extension pages with their own JavaScript. The website is a separate page. The popup cannot simply use its own `document` to inspect the website: that would describe the popup itself.

When you press **Scan form**, the popup asks the browser's `chrome.scripting` API to run `scanner.js` in the tab's accessible page frames. The scanner reads those frames' HTML structures and returns descriptions of their fields. The popup then matches them against your saved profile and shows you the results.

Injected extension code normally runs in an **isolated world**: it shares access to the page's DOM but does not share the page's ordinary JavaScript variables. The browser also limits where the extension can run. See [Chrome's explanation of content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts).

Some extensions have a background service worker. This project currently does not declare one; its popup coordinates these operations while it is open.

### A normal scan and fill

1. You open a job page and click **Scan form**.
2. The popup asks the browser for the page's frames and runs the scanner in frames it can access.
3. Each scanner finds supported fields and returns their labels, types, values, and other details.
4. The popup compares those details to your saved fields and suggests matches.
5. You review the suggestions and click **Fill selected**.
6. The extension sends each answer to the frame document where it found the corresponding field. It checks the field again, sets its value, and sends events that many websites listen for.

The extension does not submit the form. **Save filled answers** follows a similar scan, but lets you review values already present on the page and save them to your profile instead.

## 2. What do “Manifest V3” and “Chromium” mean?

**Chromium** is an open-source browser project. Chrome and Brave are examples of browsers built on Chromium. A browser includes a rendering engine for displaying pages and an extension platform that provides APIs such as `chrome.storage` and `chrome.scripting`.

**Manifest V3** is version 3 of Chrome's extension platform and manifest format. The file contains:

```json
"manifest_version": 3
```

This tells a compatible browser which extension format and rules the project uses. It is reasonable to call this a **Manifest V3 extension for Chromium-based browsers**. Manifest V3 is about the extension platform, not a name for the rendering engine.

### What makes this project Chromium-oriented?

The project uses the Chromium extension format and browser APIs, including `chrome.scripting.executeScript`, `chrome.webNavigation`, `chrome.permissions`, and `chrome.storage.local`. Its manifest and behavior are designed around those APIs and have not been verified in every browser.

HTML, CSS, and most JavaScript in the project are general web technologies, not Chromium-specific. Other browsers support parts of the WebExtensions model too, so a port may be possible, but support and behavior can differ. Do not assume the extension will work unchanged in another browser or on a phone without testing.

## 3. What does “no runtime dependencies” mean?

A **runtime dependency** is something a program needs while it is running. In this project's documentation, “no runtime dependencies” means **no separately installed third-party JavaScript libraries or packages are required for the extension's local features**. It does not mean the program needs nothing: it still needs a compatible browser and its built-in APIs.

We achieved this by writing the interface, field matching, and page scanning using the browser's built-in HTML, CSS, JavaScript, DOM, and extension APIs. There is no package installation or build step needed to load the checked-in extension files. The existing matching tests use Node.js, but Node.js is not needed to run the extension itself.

If we used a library—for example, a UI framework—we would need to include its required files in the distributed extension, usually through an installation and build process. Otherwise the extension could fail when it tries to load missing code. Libraries can make development easier, but they also introduce updates, compatibility work, package size, and security maintenance. A dependency is not automatically a bad choice.

The optional AI draft and screenshot features are different: when you choose to send a request, they depend on a configured external AI provider and network access. Ordinary form scanning and matching are local.

## 4. What are a document, DOM, frame, and iframe?

### Document and DOM

A **document** is the browser's representation of one loaded HTML page. The browser turns its HTML into a tree of objects called the **DOM** (Document Object Model). JavaScript can search and change that tree.

For example:

```html
<label for="email">Email</label>
<input id="email" type="email">
```

The label and input are **elements** in the DOM. A form control is an element a user can interact with, such as an input or dropdown.

### Frame and iframe

A **frame** is a browser context that can display a document. The main page has a top-level frame. A page can also contain an `<iframe>`, which displays another document inside the page.

```text
Browser tab
└── Main frame: company careers page
    └── iframe: application provider's form
```

Each frame has its own document. Your Databricks screenshot showed the application inside `iframe#grnhse_iframe`; its input belongs to that embedded document, not the outer page's document.

### Why scan each frame?

Searching one document does not automatically search the documents inside its iframes. The old scanner searched the main page only, so it could miss a visible form inside an iframe.

Now the popup asks the browser for the tab's frame list, then **attempts** to run the scanner in each frame. It says “attempts” because access can be denied or a frame may have navigated or disappeared. There can also be frames unrelated to the form, such as widgets; the extension cannot know which frames contain supported fields until it checks the ones it can access.

Each result records its frame document. When filling, the extension targets that same document; if it has been replaced, the user must scan again. This frame-aware path applies to form scanning and saving filled answers. Job-responsibility extraction and the draft insertion workflow have their own current limitations and do not use this same frame scan.

## 5. What does “cross-origin HTTPS frame” mean?

An **origin** is defined by three parts of a URL: **scheme, host, and port**. If any of those differs, the origins differ. The URL path does not change the origin. See [MDN's same-origin explanation](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy).

For example:

```text
https://careers.example.com/jobs     → origin https://careers.example.com
https://careers.example.com/apply    → same origin
https://forms.example.org/apply      → different host, so different origin
http://careers.example.com/jobs      → different scheme, so different origin
```

HTTPS means the connection uses HTTPS. A **cross-origin HTTPS frame** is simply an iframe loaded over HTTPS whose origin differs from the page's origin. It does not necessarily mean the two sites distrust each other; the browser treats them as separate security boundaries even when the same organization operates both.

Your understanding is close: browser-based applications often encounter cross-origin restrictions when frontend JavaScript calls another service. **CORS** is an HTTP-header mechanism a server can use to allow certain cross-origin requests by browser scripts. Cross-origin service-to-service calls outside a browser do not automatically involve CORS.

Here the issue is related but different: the extension wants to **run code in an embedded document and inspect its DOM**, rather than just make a `fetch` request to an API. A normal page's JavaScript generally cannot freely inspect a cross-origin iframe's DOM. Extensions have their own browser permission system. `activeTab` grants limited temporary access after a user invokes the extension; a frame from another origin may require additional host permission. CORS response headers are not the permission mechanism this extension uses for injecting the scanner.

The manifest declares that the extension *may ask* for HTTPS host access. When a scan encounters inaccessible HTTPS frames, the popup lists their hosts and offers **Allow access to embedded forms**. The browser asks for permission to the listed origins, which may include frames unrelated to the form. Approving is optional; accessible results can still be used if access is denied. Some restricted frames may remain inaccessible even with permission.

## 6. How does the scanner find fields?

The scanner runs inside one frame at a time. In its code, **`document` means the document of the frame where the scanner is currently running**, not always the top-level page.

This is the query:

```js
document.querySelectorAll('input, textarea, select')
```

`querySelectorAll` is a browser DOM method. Its argument is a CSS selector. Here it asks for every `<input>`, `<textarea>`, or `<select>` element in that document. The scanner converts the result to an array, filters it, and describes the remaining elements.

It does not require the inputs to be inside a `<form>` tag. It also does not automatically enter shadow roots, inspect other documents, or recognize every custom-made widget. The popup handles separate frame documents by injecting the scanner into each accessible frame.

### Why filter the results?

The query finds many controls that should not be treated as reusable profile answers. The scanner keeps controls that have a rendered rectangle, are not disabled or read-only, and pass its type and sensitive-name checks. A rendered rectangle is a practical visibility check, but it does not prove a user can see or interact with the element in every situation.

It excludes types including hidden inputs, passwords, file uploads, checkboxes, radio buttons, submit/reset/button inputs, color pickers, and sliders. It also checks the discovered label, name, placeholder, and `autocomplete` text for terms such as `password`, `otp`, `credit card`, `cvv`, and `captcha`.

**Sensitive-looking** means the text matches one of those patterns; the scanner does not truly understand the field. The goal is to reduce accidental collection or filling of credentials, payment details, and verification codes. This rule can miss sensitive fields or exclude a harmless field by mistake. In particular, it is not a guarantee that every sensitive value is protected. Review captured answers before saving.

## 7. How does it know what a field is called?

Websites can describe the same field in several ways. Consider:

```html
<label for="email">Email address</label>
<input id="email" name="contact_email" autocomplete="email"
       placeholder="you@example.com">
```

- **Associated HTML label:** `<label for="email">` points to the input with `id="email"`. A label can also wrap an input. This is often the text visible beside the field.
- **`aria-label`:** A text label placed directly on an element, mainly to give assistive technologies an accessible name, for example `aria-label="Email address"`.
- **`aria-labelledby`:** Contains IDs of other elements whose text labels the control, such as `aria-labelledby="email-heading"`.
- **`placeholder`:** Example or hint shown inside a field, often before it has a value. It can be a poor label: `you@example.com` is not the question itself.
- **`name`:** A developer-provided identifier commonly used when submitting form data, such as `contact_email`.
- **`id`:** A document identifier used for links between elements, styling, or scripts, such as `email`.
- **`autocomplete`:** A hint describing the kind of data, such as `email` or `given-name`; the scanner uses it for matching and sensitive-pattern checks, not as the displayed label fallback.

This implementation prefers associated label text, then `aria-label`, then `aria-labelledby` text, then placeholder, name, and ID. If none is available, it uses “Unlabelled field.” This is a **project-specific heuristic**, not the browser's full accessible-name algorithm. It prefers an explicit visible label, then other naming hints, and uses technical identifiers as fallbacks. Real websites can be inconsistent, and the chosen label can be wrong or include extra characters such as a required-field asterisk.

The scanner also looks for context such as a fieldset legend or section heading. That can help distinguish, for example, an institution field under SSC from one under HSC.

## 8. How are dropdowns handled?

A standard HTML dropdown is a `<select>` containing `<option>` elements:

```html
<select name="country">
  <option value="bd">Bangladesh</option>
  <option value="ca">Canada</option>
</select>
```

The important detail is that the **stored value** can differ from the **text a person sees**. If Bangladesh is selected above, the value is `bd`, while the displayed text is `Bangladesh`.

**Reading:** If the select's current value is nonempty, the scanner takes the selected option's displayed text, falling back to its value if needed. This makes a captured answer easier to understand and reuse. The scan also records the dropdown's option texts and values.

**Filling:** Given a saved answer such as `Bangladesh` or `bd`, the scanner looks for an option whose text or value matches it, ignoring letter case. If it finds one, it sets the select to that option's underlying value. If none matches, it reports **No matching dropdown option** rather than guessing.

Challenges and limits:

- Equivalent answers can have different wording, such as `USA` and `United States`; the current exact matching does not infer they are equivalent.
- A dropdown may use a nonempty default such as “Please select.” The scanner can treat it as an existing value; review the result and use overwrite only when appropriate.
- A multi-select can have several selected options; the current capture does not preserve all selections.
- Some dropdowns are custom widgets built from non-`select` elements; the scanner may not recognize them.
- Some sites depend on JavaScript events after a selection changes. The extension sends `input` and `change` events, but it cannot guarantee every site will respond correctly.

## 9. Why exclude checkboxes and radio buttons?

They need different handling from a text field. A text input usually has one text value. A checkbox has a **checked/unchecked state**, and several checkboxes may represent a list of selected answers. Radio buttons typically form a group in which one option is chosen. Their `value` attribute alone does not tell you whether an option is selected.

There is also a meaning problem. A checkbox might say “I agree to the terms” or confirm a legal declaration. Automatically checking it based on a saved profile could make a choice the user has not reviewed for this application.

For these reasons, the current version skips checkbox and radio controls entirely, both when reading and filling. They could be supported later by reading their checked states, understanding groups and labels, and asking the user to review sensitive choices. That is not implemented yet.

## 10. Other challenges and how this project handles them

| Challenge | Current approach | Remaining limitation |
| --- | --- | --- |
| Different wording for the same question | Compare normalized labels, keys, aliases, context, name, placeholder, and autocomplete; show a suggested match. | This is a heuristic and can be wrong. Tied scores are left unmatched. |
| Separate first and last names | Provide separate saved fields. | The extension does not guess how to split a full name. |
| A form changes after scanning | Re-check the field's label, name, and type at its index; target the original frame document. | Identical fields can still be ambiguous; scan again after changes. |
| Existing answers | Leave a field alone by default; the user can choose to replace answers. | A site's placeholder/default selection can appear to have a value. |
| React and other dynamic pages | Use the native value setter and send `input` and `change` events. | Some sites use custom widgets or other state handling and may not accept the change. |
| Responsibility extraction | Find a recognizable heading and collect nearby sibling text. | Heading wording and page layouts vary; review the extracted text. |
| Profile transfer | Export a JSON backup and import it on the other device. | The file contains personal information, excludes the API key, and importing replaces existing extension data. |

No performance benchmark is available. The implementation works on demand, limits its queries to relevant element types, and performs ordinary matching locally; these are design choices, not proof of a particular speed.

For the concise implementation reference and current testing status, see [TECHNICAL_DETAILS.md](TECHNICAL_DETAILS.md).

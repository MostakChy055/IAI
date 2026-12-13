# Form Filler: features and token usage

Form Filler is an on-demand Brave and Chromium extension that stores a reusable profile locally and helps fill application forms. Ordinary form matching uses local rules and no AI tokens. Optional AI requests support screenshot-based profile import and tailored writing.

## Important features

### Local profile and custom fields

Profile values, labels, unique keys, and alternative names are stored in browser-local extension storage. Users can add, edit, and remove fields, including English and Bangla names, education, employment, and other information. Alternative names help recognize different wording. New fields appear at the top of the editor.

### Scan, review, and fill

The extension scans supported visible fields on the current page only after the user clicks **Scan form**. It uses labels, section headings, field attributes, and saved aliases to suggest profile values. The user reviews or changes each selection before filling. Existing answers are preserved unless the user enables replacement, and the extension never submits the form.

Users can remember selections for a site and rescan after the page changes. Passwords and common one-time-code, payment-card, and CAPTCHA fields are excluded by rules. File uploads, checkboxes, radio buttons, some embedded forms, and custom controls may require manual work.

### Import answers from a screenshot

A user can upload a filled form screenshot, manually crop the relevant area, review the resulting image and text request, and explicitly send it to a configured vision model. The returned answers are presented for review; each must be selected and assigned to an existing field or a new field before it is saved.

The model receives existing field keys, labels, and aliases to suggest reuse, but not saved field values. The extension also checks for exact normalized label or alias duplicates when creating a field. Similar or differently worded duplicates can still require a manual decision.

### Tailored writing

Users can save a résumé or verified career summary and a base cover letter. For a job application, they paste relevant job details, review and edit the request, and explicitly generate a draft using a configured OpenAI-compatible provider. The result can be edited, copied, or inserted into a supported form field. Users should verify the facts before submitting.

### Backup, privacy, and lightweight operation

A JSON export and import provide backup and restore; exports omit the API key. Browser storage and backup files are not encrypted. Imported backups replace existing extension data, and uninstalling the extension removes its stored data. AI requests send the reviewed content to the configured provider, so users should avoid including unnecessary sensitive information.

The extension uses plain HTML, CSS, and JavaScript, with browser-local storage and on-demand script injection. It has no local server, local AI model, database server, or continuous page scanner. Its resource use has not been benchmarked.

## Token and cost controls

### Ordinary form filling

Rule-based matching runs locally, so scanning, matching, selecting saved fields, and filling them use **zero AI tokens**. Saved site-specific selections can be reused on later scans without an AI call.

### Screenshot analysis

- **Manual region selection:** Only the selected crop is sent, which removes unrelated parts of the screenshot and can reduce image processing costs depending on the model and provider. There is no automatic form-boundary detection.
- **Local resize:** The crop is reduced to at most 1,600 pixels on its longest side before sending. This limits image dimensions but may make small text harder to read.
- **Image detail:** Users can choose high or low detail. Low detail may cost less with a supporting provider, but it can miss small text.
- **One request per extraction:** Each explicit send makes one vision request; the extension does not automatically make a second analysis call.
- **Structured response:** The prompt requests a JSON answers array containing labels, values, and matching existing keys. This encourages compact, reusable output, but the provider is not forced to enforce a schema.
- **Output cap:** The request sets `max_tokens` to 1,200. A long form may be truncated or return incomplete JSON.
- **Compact profile context:** The request includes all stored field keys, labels, and aliases, but omits their saved values. A large field catalog still increases text input tokens.
- **JPEG encoding:** The cropped image is encoded as JPEG at quality 0.85. This can reduce transfer size; file size alone does not determine image token charges.

### Tailored writing

- The user chooses and can edit the job excerpt, career facts, and base letter before sending. The extension does not automatically select or summarize relevant facts, so shorter relevant inputs depend on the user.
- Each generation action sends one request with an output limit of 400 tokens. The default instruction asks for a letter of at most 200 words; the token cap may still truncate a response.
- The interface estimates text input tokens as approximately one token per four characters and can estimate cost from user-entered prices. Actual tokenization, output length, prices, and billing can differ.

### What these controls do not guarantee

Image charges depend on the provider, model, detail setting, and image processing rules. The extension displays image dimensions and approximate file size, but does not calculate image tokens or image cost. Resizing, JPEG compression, cropping, and low detail do not guarantee a lower bill for every provider or model. Cropping and resizing trade detail for potentially lower cost; always check extraction accuracy and provider pricing.

## Current boundaries

The extension does not automatically detect the screenshot region, run local OCR, dynamically select only relevant profile fields for the vision prompt, calculate exact token usage, or measure actual savings. It does not automatically calculate experience from employment dates or guarantee that every form or AI-generated answer is correct.

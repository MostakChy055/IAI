# Form Filler

A small, on-demand Brave / Chromium extension. It stores your profile in the browser, matches common form labels locally, and can optionally request a tailored draft from an OpenAI-compatible provider. No server, build step, or AI call is needed for ordinary filling.

## Install

1. Open `brave://extensions`, enable **Developer mode**, and choose **Load unpacked**.
2. Select this folder. Open the extension and choose **Profile settings**.
3. Enter the values you want to use, add any custom fields and comma-separated aliases, and save.
4. On an application page, open the extension, choose **Scan form**, review each selection and choose **Fill selected**. Rescan after the page changes. Save selections for a site if useful; the label and other field details are checked again on future scans.

The extension never submits a form. Existing values are left alone unless you select the overwrite option. Review all answers before submitting. Passwords, common one-time-code and payment fields, file uploads, checkboxes, and CAPTCHA fields are excluded. The scanner also checks accessible embedded frames. If it reports that an embedded form needs access, choose **Allow access to embedded forms** and approve the listed sites, then review the results. Custom widgets, restricted frames, pages with unusual layouts, and some controlled fields may require manual entry. Browser internal pages cannot be scanned.

First and last name are separate profile fields; add their values in settings when a form asks for them separately. Existing full names are not automatically split.

## Save answers from a filled form

On a filled form, choose **Save filled answers**. Review each captured value and choose an existing profile field, a new field, or Skip. Choose **Save selected answers** to add or update your profile. Only supported visible controls are read; sensitive and unsupported controls remain excluded. Dropdowns are saved by their displayed text.

## Optional draft generation

In settings, save a verified résumé summary and base cover letter, and configure an HTTPS OpenAI-compatible chat completions endpoint and model. An API key can be entered when generating or stored in settings. Open **Write a draft** on the application page, paste relevant job details, edit the facts and template, then prepare and review the exact message. Sending requires an explicit click and provider access permission. Review the returned draft, then copy it or select a field on the original page and insert it. The provider receives the displayed message, model, and output limit. Use the separate **Job responsibilities** button on a job page to extract a responsibilities section, review it, and copy it for use in a draft. Extraction relies on a recognizable heading and may not work on every layout. The token and cost figures are rough estimates; enter current prices in settings if desired.

## Import a filled form from a screenshot

In profile settings, choose **Import from screenshot**. Select a PNG, JPEG, or WebP image, drag a crop around the form, and review the resulting image and request before sending them to a configured OpenAI-compatible vision model. The screenshot is processed locally until you choose to send it. The crop is reduced to at most 1600 pixels on its longest side; choose low detail if your provider supports it and the text is still readable. The request includes field keys, labels, and aliases so the model can suggest existing fields, but not their saved values. Image-token pricing depends on the provider and model, so consult their pricing for a reliable estimate.

Check extracted answers and their destinations before applying. Existing answers are only replaced when selected; duplicate labels are blocked when creating fields. Similar fields may still need a manual choice. The model can misread handwriting, small text, or values, and can miss sensitive material, so crop carefully and verify the result. The provider must support image input in the chat completions API and the selected detail setting.

## Move your profile to another device

In **Profile settings**, choose **Export backup** on the first device. Transfer the downloaded JSON file securely, then choose **Import backup** in profile settings on the second device. Import replaces the second device’s current extension data, and the backup excludes the API key. The backup contains personal information.

Browser autofill profiles are separate from extension storage and cannot be read directly. To reuse browser-saved values, autofill a form in your browser, open the extension, and choose **Save filled answers**. Review the captured values and destinations; unsupported and sensitive controls are excluded.

## Privacy and backup

Profile information, site mappings, writing materials, and an optional API key are stored in `chrome.storage.local` in this browser profile, not encrypted. Keep the device and browser profile secure. The JSON export excludes the API key but contains personal information; protect the backup. Import replaces saved extension data. Uninstalling the extension removes its browser storage, so export a backup first. No analytics are included.

## Technical details

Start with [EXTENSION_GUIDE.md](EXTENSION_GUIDE.md) for an introduction to extensions, frames, permissions, and form controls. See [TECHNICAL_DETAILS.md](TECHNICAL_DETAILS.md) for the concise implementation reference.

## Checks

Run `node tests/matching.test.js` with Node.js installed. The extension itself has no runtime dependencies.
# IAI

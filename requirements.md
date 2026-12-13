Requirements:
Okay, i want to build a very light-weight brave extension. These are the requirements:

- I want to automatically fill out forms. Or at the very list, i want answers to the questions of the forms in the page i'll be visiting (in which page, i'll turn on the extension)
- The form will contain very basic of information. Name (In Bangla & English, block letter, and normal), Experience, Company, address, SSC, HSC, BSC, result and institure, father's name, mother's name, etc I should be able to add fields later, so that those fields of the form gets filled out as well
- I want a dynamic field as well. For example: some form require cover letter, for customized cover letter: i'll give / store a cover letter before hand, and according to the job description  and my resume (which will be stored previosuly as well) should be modified and filled

Now functional requirements:

- My laptop can't handle minimal of load, so i want this very light-weight.&#x20;
- I want minimal AI usage. I don't want to waste a lot of token on this. So, a way i can think of is: first deduce what information is needed to fill out the form. Then do sql query to fetch the information.&#x20;
  - But where should these information be stored? Should i run a server all the time? As i told you my laptop can't handle load at all. But eventually we'll need a trade off.
  - How to make the extension light-weight? As much as possible?




Initial Plan:
Yes—this is very feasible, and your laptop does **not** need to run a server, database server, or local AI model.

I would build it as an **on-demand Brave extension**:

1. Store your information locally in the browser.
2. When you click the extension on a form, inspect the form fields.
3. Match recognizable fields against your saved information using rules.
4. Show uncertain fields for you to resolve.
5. Use an online AI model only when you explicitly request something like a customized cover letter.

For most ordinary forms, that means **zero AI calls and zero tokens**. Brave supports Chromium extensions and Manifest V3, so a lightweight Chrome-compatible extension is a suitable starting point. [Brave Help Center](https://support.brave.app/hc/en-us/articles/360017909112-How-can-I-add-extensions-to-Brave?utm_source=chatgpt.com)

## 1. Where should your information be stored?

For the first version, use **`chrome.storage.local`**, which is built into the browser.

Think of it as a small, persistent key–value store reserved for the extension:

```json
{
  "name": {
    "english": "Mostak Mahmud Chowdhury",
    "bangla": "আপনার বাংলা নাম",
    "english_block": "MOSTAK MAHMUD CHOWDHURY"
  },
  "education": {
    "bsc": {
      "degree": "B.Sc. in CSE",
      "institution": "CUET",
      "cgpa": "3.70",
      "scale": "4.00"
    }
  },
  "employment": {
    "company": "Samsung R&D Institute Bangladesh",
    "designation": "Software Engineer"
  }
}
```

You would add your actual information through a settings page, including new custom fields whenever needed.

| Option | Extra software running? | Suitable for you? |
|---|---:|---|
| **`chrome.storage.local`** | No | **Best starting point** for structured personal information and text |
| IndexedDB | No | Useful later if you need larger or more complex local data |
| SQLite with a local server | Yes, if accessed through a separate server | Unnecessary complexity for this use case |
| Remote database/server | No local server, but requires internet and hosting | Useful only if you later need syncing across devices |

Chrome documents a default `storage.local` limit of **10 MB**. That is plenty for structured profile details, cover-letter templates, and extracted résumé text, though you should measure if storing many documents. Data is local to that browser profile and is removed when the extension is uninstalled, so an **export/import backup** feature matters. [developer.chrome.com](https://developer.chrome.com/docs/extensions/reference/api/storage?hl=en\&utm_source=chatgpt.com)

### Do you need SQL?

Probably not. Your instinct—**identify what is needed, then fetch only the relevant information**—is good. SQL is only one way to perform the retrieval.

If the extension identifies a field as `education.bsc.cgpa`, it can retrieve that value directly from the stored object. There is no need to start a database process or write a query:

```javascript
profile.education.bsc.cgpa // "3.70"
```

For a personal profile with tens or hundreds of fields, a structured object and a small lookup table should be more than sufficient. If your data model becomes much more complex later, IndexedDB provides a local database without requiring a server.

---

## 2. How would it recognize what a form is asking?

A form field often includes clues in its HTML:

- Its visible label: `Full Name`
- Placeholder: `Enter your full name`
- HTML attributes such as `name`, `id`, and `autocomplete`
- Nearby section titles such as `SSC`, `HSC`, or `Education`
- The field type: text, date, select, checkbox, etc.

The extension can inspect those clues after you click **Scan form**.

### Example: rule-based matching

You maintain a mapping between variations of a question and a saved profile field:

```javascript
{
  key: "name.english",
  aliases: [
    "full name",
    "name in english",
    "applicant name",
    "candidate name"
  ]
}
```

For Bangla:

```javascript
{
  key: "name.bangla",
  aliases: [
    "নাম",
    "বাংলায় নাম",
    "নাম বাংলায়",
    "name in bangla",
    "name in bengali"
  ]
}
```

The matching process could work like this:

```text
Form asks: "Applicant's Name in English"

1. Read label and other field attributes.
2. Normalize capitalization and punctuation.
3. Compare with saved field names and aliases.
4. Find a strong match: name.english.
5. Retrieve the saved value.
6. Show the proposed value or fill it.
```

This uses **ordinary JavaScript**, not AI.

### Handling ambiguous labels

Consider this form:

| Section | Field label |
|---|---|
| SSC | Institution |
| HSC | Institution |
| B.Sc. | Institution |

The word “Institution” alone is insufficient. The extension should inspect the **surrounding section** as well:

```text
SSC + Institution  → education.ssc.institution
HSC + Institution  → education.hsc.institution
B.Sc. + Institution → education.bsc.institution
```

If it cannot tell which value belongs there, it should ask you to select the right field rather than guess.

For example:

> **“Institution” — Which saved value should be used?**  
> - SSC institution  
> - HSC institution  
> - B.Sc. institution  
> - Leave blank

It can remember your choice for that website and form, then suggest it the next time. The saved mapping should still be checked against the current form because websites can change their layouts.

### Confidence levels

I would use three simple levels:

| Match | Example | Behavior |
|---|---|---|
| **High confidence** | “Father’s Name” → `father.name` | Propose or fill |
| **Uncertain** | “Institution” with unclear context | Ask you |
| **No match** | “Relevant professional achievements” | Leave blank and offer suggestions |

These would be **rule-based confidence levels**, not guaranteed probabilities. Even a strong-looking match can be wrong, so the final form still needs review.

---

## 3. How do you add fields later?

The extension should have an **Add field** button in its profile settings.

For each field, you could enter:

```text
Field name:       Master's thesis title
Value:            [Your value]
Alternative names:
  - Thesis title
  - Research title
  - Dissertation title

Language:         English
Category:         Education
```

You should also be able to choose a more specific key, such as `education.masters.thesis_title`, so it is not confused with a B.Sc. thesis.

For repeatable information, such as employment and education, I would use structured entries rather than only free-text fields:

```text
Employment entry 1
  Company: Samsung R&D Institute Bangladesh
  Role: Software Engineer
  Start date: ...
  End date: Present

Employment entry 2
  Company: ...
  Role: ...
```

Then, the extension can answer different questions from the same entry: company, designation, start date, or employment history.

### Block letters and calculated fields

Some answers can be derived without saving duplicates:

```javascript
englishName.toUpperCase()
```

Dates can also be used to calculate experience where the dates are known. But “experience” is ambiguous: a form might ask for **total experience**, **relevant experience**, or experience **in a particular role**. The extension should show what it calculated and let you correct it.

For Bangla names, store the version you personally approve. Do not rely on automatic transliteration for official forms.

---

## 4. How would the AI-powered cover letter work?

This is where AI can be useful: it can adapt a saved letter to a particular role while drawing on your verified résumé.

However, it should run **only when you request it**.

### Proposed workflow

1. You store:
   - A base cover letter.
   - Résumé text or a concise, verified career profile.
   - Optionally, reusable achievement snippets.

2. On a job application page, click **Generate customized answer**.

3. Provide or select the job description. Some pages contain it; on others, you may need to paste it.

4. The extension selects relevant career details and sends them, with the job description and your chosen template, to an AI provider.

5. You review and edit the result.

6. Click **Insert into form**.

7. You submit the application yourself.

```mermaid
flowchart TD
    A["Open form and scan"] --> B["Match saved fields locally"]
    B --> C["Review and fill basic fields"]
    C --> D{"Customized answer needed?"}
    D -->|Yes| E["Select job details and career facts"]
    E --> F["Generate draft online"]
    F --> G["Review and insert"]
    D -->|No| H["Review completed form"]
    G --> H
```

### How to keep token use low

Your proposed approach is right: **retrieve relevant facts first, then ask the model to write**.

For example, for a Java/Spring role, send a compact selection:

```text
Relevant experience:
- Software Engineer at Samsung R&D Institute Bangladesh.
- Java, Spring Boot, PostgreSQL, Redis, Kubernetes.
- Worked on a cloud-native hospitality IoT platform.
- Improved scalability and resilience in a multi-pod system.

Job requirements:
- Java and Spring Boot
- Distributed systems
- PostgreSQL

Task:
Adapt the supplied cover-letter template to this role.
Use only the provided facts. Do not invent experience.
Maximum 200 words.
```

You do not have to send your parents’ names, address, SSC result, or other unrelated personal details to write this letter.

Further savings:

- **Do not use AI to fill fields that rules can handle.**
- Store a **short verified career summary**, so you do not send a long PDF every time.
- Select only relevant job-description sections; allow manual selection if automatic extraction is unreliable.
- Set a maximum output length.
- Reuse a draft when you are satisfied, rather than automatically regenerating it.
- Make model and provider configurable, so you can choose based on current cost and quality.

Actual cost depends on the model, the input and output token counts, and the provider’s current prices. The extension can show an **estimated token count and cost before sending**, once a provider and model are selected; the estimate may differ from the billed amount.

### One AI call or two?

I would start with **one call for generation**. Use local rules to select relevant information first.

A second AI call to summarize or extract requirements might improve difficult cases, but it also adds cost and latency. Add that only if real testing shows that local selection misses too much.

An optional separate AI feature could help map *unrecognized* form questions, but it should send only the necessary labels and available field names—not the entire profile—and ask for your confirmation.

---

## 5. How lightweight would this be?

The design minimizes work by making the extension **event-driven**:

- No server running in the background.
- No local large language model.
- No database service.
- No continuous scanning of every page.
- Form inspection happens when you click the extension.
- Local matching handles ordinary fields.
- AI network calls happen only on request.

Manifest V3 supports an extension service worker that can be started for events and stopped when idle. The extension still has some browser overhead while installed or active; its exact memory and CPU use should be **measured on your laptop**, not assumed.

For implementation, I would start with:

| Component | Choice |
|---|---|
| Browser support | Brave / Chromium extension, Manifest V3 |
| Interface | Plain HTML, CSS, and JavaScript |
| Profile storage | `chrome.storage.local` |
| Form inspection | Script injected on demand |
| Matching | Rules, aliases, section context, saved corrections |
| AI | Optional hosted API, invoked manually |
| Export | JSON backup, preferably with an encrypted option |

You know Vue and TypeScript, so either would be reasonable if they help you maintain the code. But a small plain-JavaScript interface is enough for an initial version. The main performance decision is **avoiding always-on work**, not simply avoiding a UI framework.

For permissions, the extension can use `activeTab` and `scripting` to access the page after you invoke it, instead of requesting permanent access to every site. `activeTab` grants temporary access and does not work on certain restricted browser pages. [developer.chrome.com](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab?authuser=3\&utm_source=chatgpt.com)

---

## 6. Practical limitations to plan for

Form filling is more complicated than setting text in an HTML input:

- **React/Vue-controlled fields:** Some sites may require the extension to trigger the events the application expects, or the site may ignore the inserted value.
- **Dropdowns and dates:** A stored value must match the site’s accepted options and date format.
- **Dynamic forms:** A new field may appear only after you answer another question. A **Rescan** button can handle this without continuous monitoring.
- **Custom controls and embedded forms:** Some controls or forms inside cross-origin frames may need additional handling or permissions, and some cannot be filled reliably.
- **Uploads and CAPTCHA:** Treat file upload and CAPTCHA as manual steps.
- **Unclear questions:** Sometimes the extension can only suggest an answer for you to copy or insert manually.

So the realistic goal is **reliable assistance across common forms**, not a promise that every website will work automatically.

## 7. Privacy and data protection

Your saved information could include sensitive personal and family details. I would build these controls into the initial design:

- **Preview before filling**, with the website domain visible.
- **Never automatically submit** a form.
- Do not overwrite answers you already entered unless you choose to.
- Require explicit action before sending résumé or job-description text to an AI provider.
- Show exactly what text will be sent and allow you to remove information.
- Provide a way to export and restore your profile.
- Avoid collecting passwords, one-time codes, or payment details.

`chrome.storage.local` is persistent storage, but it should **not be treated as a password-protected vault**. If you want stronger protection against someone accessing the browser profile or backup files, we can add optional passphrase-based encryption using the browser’s cryptography APIs. That introduces an unlock step and has key-management limitations; it also cannot protect information while it is unlocked and being used.

## My recommended first version

Build the extension in this order:

1. **Profile manager:** Save your information, custom fields, aliases, and export/import backups.
2. **Form scanner:** Identify fields on the current page and show proposed matches.
3. **Review and fill:** Fill selected fields; show unknown or ambiguous fields.
4. **Remember corrections:** Save site-specific mappings that you approve.
5. **AI cover letters:** Add optional provider configuration, selective context, cost estimate, generation, and review.

This gives you a useful extension after the first three steps, without needing an AI subscription or an always-running process. The AI feature can then be added without changing the basic architecture.




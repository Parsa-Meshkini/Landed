# Guided lessons (drop-in JSON)

Any valid `*.json` file in this folder shows up in the app automatically under **Learn > Guided lessons**, at `/learn/guide/<slug>`. No code change is needed.

> Preview approach: these files ship inside the browser bundle, so the quiz answers are visible to anyone who looks, and the quiz is graded in the browser. The real server-graded lessons are untouched. Lesson text is English only for now.

## Add a lesson

1. Generate the lesson with ChatGPT using the agreed prompt (schema: `slug, title, summary, readMinutes, sections[{heading, body, doThis}], keyTerms[{term, definition, keepEnglish}], mistakes[], example{title,label,content}, sources[{title,url,lastVerified}], quiz[{prompt, options[4], correctIndex, explanation}], footer`).
2. Save it as `<slug>.json` in this folder. The `slug` inside the file must equal the file name.
3. From `frontend/`, run `npm test`. A bad file fails with a list of problems. Fix the JSON (or ask ChatGPT to) and run again.
4. Read the lesson in the app (`npm run dev`, then `/learn`). Facts are not checked by the tests: you must verify them against the official sources.

At runtime an invalid lesson is skipped (and warned about in the dev console); it never breaks the page.

## What each validation error means

| Message | Fix |
| --- | --- |
| `slug must be kebab-case` / `must equal the file name` | Lowercase words joined by hyphens; rename file or slug so they match. |
| `title` / `summary` / `footer` must be non-empty | Fill them in. |
| `readMinutes must be a number from 1 to 60` | Use a number, not text. |
| `sections must be an array of 3 to 12 sections` | Add or merge sections. |
| `sections[i].heading/body/doThis` | Every section needs all three, non-empty. |
| `quiz must have exactly 5 questions` | Exactly five. |
| `quiz[i].options must be exactly 4 non-empty strings` | Four answer choices. |
| `quiz[i].correctIndex must be an integer from 0 to 3` | Zero-based index of the right option. |
| `quiz[i].explanation` | Explain why the answer is right. |
| `sources` / `url must be an https:// URL` / `lastVerified ... YYYY-MM-DD` | At least one source, secure link, date like `2026-12-04`. |
| `mistakes`, `keyTerms[i]`, `example` | Non-empty mistakes list; each term needs term and definition; example needs title, label, content. |
| `Safety: ... give their SIN to Landed` | A sentence mentions Landed, a SIN and a hand-over verb (enter, type, upload, send, share, email...) without a negation. Landed never collects a SIN. Reword, e.g. "Landed never asks for your SIN." The check is a simple heuristic, so still read the lesson yourself. |

## Mark sources as verified

Each lesson shows "Sources have not yet been verified by Landed. Check the official site before you act." until you verify it. After checking every source yourself, update `lastVerified` dates and add the slug to the `verifiedLessons` set in `src/lib/rich-lessons.ts`:

```ts
export const verifiedLessons: ReadonlySet<string> = new Set<string>(['sin-and-cra-basics'])
```

## Link a checklist step

Edit `STEP_TO_RICH_LESSON` in `src/lib/rich-lessons.ts` (`{ 'checklist-step-slug': 'lesson-slug' }`).

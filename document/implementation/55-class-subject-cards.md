# 55 — Class Subject Cards

> **Status:** design approved 2026-12-29; built on `feat/class-subject-cards`.
> **Requirement IDs:** FR-CURR-05, NFR-A11Y-01.

## Why

The subject cards of spec 54 are a gradient and a letter or icon, the same in every class, and grey while a subject has no
lessons. The owner wants cards that attract children and that differ from class to class, and wants every future subject
to follow the same instructions.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. SVG drawn in code: a place per class, objects per subject** | Sharp, light, no migration. New art is a code change | **Chosen** |
| B. A picture uploaded for each subject and class | Art changes without code, but needs a table, admin screens and 26 finished pictures | Rejected |
| C. One picture per subject with a class badge | Quick, but the classes look nearly the same | Rejected |

## What was built

- `apps/web/features/content/subject-art/`: five places, 26 drawings, and `SubjectArt`, keyed by `icon` and class.
- `SubjectCard` is a white card with the drawing over the subject's name. An empty subject looks the same but flat.
- **Style, confirmed by the owner from a sample on 2026-12-29:** pale one-tone backdrop, ink line, white, and one accent
  made from the subject's palette. A first, many-coloured version was rejected as too bright.
- A subject or class with no drawing gets the class's place with the plain icon.
- `create-content` gains `subject-cards.md`, the instructions for a new subject, and `illustration-guide.md`, the same
  style for new lesson, activity, quiz and story pictures. Existing pictures are not redrawn.

- The subject form in the admin panel shows the card of each chosen class, and warns when another subject already has the
  picture, because a shared picture means shared drawings.

No change to the API, the database or the subject page's banner.

## Done when

- `SubjectArt.test.tsx` proves a drawing for every class in its `TAUGHT_IN` table, and no two alike. The table is kept in
  step with `packages/db/prisma/curriculum.ts` by hand; a class missed there shows the plain icon, never a blank card.
- The home page is checked at 360, 768 and 1280px with four and with six subjects.
- `pnpm verify` passes.

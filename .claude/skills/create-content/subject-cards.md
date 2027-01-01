# Draw a subject's home-page cards

Every subject has one illustrated card **for each class it is taught in**, and no two cards in the app are alike. A
subject taught in Class 1–5 needs five drawings. It is not finished until all of them are drawn.

The drawings are SVG components in `apps/web/features/content/subject-art/`. This is a code change: work on a branch from
`dev`. The subject's row and status stay the owner's, in the admin panel; you never publish it. Its topics: `SKILL.md`, "Create a topic".

## The idea

**The class gives the place, the subject gives the object and the accent colour.** Never redraw or recolour a place for
one subject.

| Class | Place, as a faint backdrop (`places.tsx`) | Level of the idea |
| --- | --- | --- |
| 1 | Village home | Name it, count it: a first letter, one-two-three |
| 2 | Market stall | Put together: letters in a row, equal groups |
| 3 | River | Read, sort, grow: a book, shapes, a seedling |
| 4 | Fair | Connect: a conversation, one quarter shown two ways, a circuit |
| 5 | City | Reason and explore: a chart, orbits, a telescope |

## Steps

1. **Agree the subject** with the owner: English and Bangla names, slug, classes, two colours unlike the other
   subjects' (the first becomes the cards' accent), and one line per class saying what idea the card will show. Wait for their yes before drawing.
2. **Give it its own icon key.** Drawings are found by `icon`, so two subjects sharing a key would share cards. Add the
   key to `SUBJECT_ICONS` in `packages/types/src/api/content.ts`, and a Lucide icon for it to `PICTURES` in
   `apps/web/features/content/SubjectIcon.tsx`. Never use `book`: it means "not drawn yet".
3. **Draw** `subject-art/<icon>.tsx`, exporting a `ClassDrawings` with one component per class. Read `idea.tsx` first; it
   is the pattern. Add it to `SUBJECT_DRAWINGS` in `SubjectArt.tsx`.
4. **Test:** add the subject's classes to `TAUGHT_IN` in `SubjectArt.test.tsx` and raise the total there.
5. **Seed it,** if the owner wants it in every database: a row in `packages/db/prisma/curriculum.ts` and in the
   playbook's §3, together.
6. **Look at it.** Open the home page as a child of each class, at 360px and 1280px wide. Passing tests do not show a bad
   drawing.
7. **Check:** `pnpm lint`, `pnpm typecheck`, `pnpm --filter web test`. Then show the owner a picture of every card.

## Drawing rules

[`illustration-guide.md`](illustration-guide.md) applies in full. For these drawings that means:

- The box is 240 × 160 and objects stand on y = 132, in the middle, between **x 16 and 224**. Leave the backdrop visible.
- Keep the idea out of the **top right corner** (x over 193, y under 47): a finished subject's tick covers it on a phone.
- **One idea, one to three objects.** On a phone the drawing is about 130px wide: anything under 15 units disappears.
- **Paint is `PAINT` only:** `ink`, `white`, `accent` and `tint`. The accent comes from the subject's own colour in the
  database, softened, so never write a colour in a drawing. Put it on the part that carries the idea.
- `SubjectArt` sets the outline and no fill; give every closed shape a fill. Inside a scaled group, divide `strokeWidth`
  by the scale so lines stay even.
- Reuse `pieces.tsx`: `At`, `Letter`, `Tile`, `Bubble`, `Person`. A thing two files need moves there.
- **Correct:** quarters are equal, a count is the count the class learns, the bird has its real markings.
- A letter or very short word the subject itself teaches is allowed. No subject or class name: the card says it below, in
  the child's language.
- Nothing moves, no `id` attributes (the same drawing can be on a page twice), and no uploaded or downloaded images.

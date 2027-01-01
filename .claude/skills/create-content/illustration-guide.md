# Illustration guide

For every new picture a child sees. Lesson cards, activities, quiz questions and subject cards follow the calm look, in the
owner's words: less colour, comfortable for the eye, clean, simple, intelligent and meaningful. **Stories are different:**
colourful and gently animated, see [Story pictures](#story-pictures).

`document/design.md` §9 is the rule; this is how to follow it. Pictures already in lessons stay as they are unless
the owner asks.

## Before drawing or choosing a picture

Finish this sentence: **"This picture helps the child understand that …"** If you cannot, there should be no picture, or
a different one. Put the idea in the picture itself: three baskets of two *are* 3 × 2; a child smiling beside a sum is
decoration.

If the picture must be exact (a count, a fraction, a position, an amount), use a diagram, never an illustration.

## The look

| | Rule |
| --- | --- |
| Idea | One per picture. One to three objects, large, with empty space around them |
| Background | White or one very pale tint. If a place matters, a faint shape of it in a slightly deeper tone, no outline |
| Line | One dark ink (`#3D3A50`), even width, round ends |
| Colour | Ink, white and **one soft accent**, plus a pale tint of that accent. The accent marks the part to look at |
| Second accent | Only when the difference *is* the lesson: two groups added together, day and night |
| True colours | Allowed when the colour is the fact: a ripe and an unripe mango, a flag. Soften them; keep the rest plain |
| Shapes | Flat and simple. No gradients, shadows, textures, sparkles or patterns |
| Faces | People and animals have them. Letters, numbers, fruit and tools do not |
| People | Children aged 6–10 or familiar adults, simply drawn, girls and boys equally, doing something |
| Setting | What a child in Bangladesh knows. Nothing scary, religious, political or branded |
| Words | None in an uploaded picture. Labels go in a `labelled-image` diagram, so they can be translated. One exception: a lesson from a Bangla or English book may draw the letter it teaches |

The accent is the subject's own colour, softened: green for Bangla, blue for English, burnt orange for Mathematics,
purple for Primary Science, brick red for Bangladesh & Global Studies, ochre for General Knowledge.

It should still be friendly. Calm does not mean sad or grown-up: round corners, clear objects, a little life.

## By kind of content

**Lesson cards.** The picture shows what that card's text says and nothing from a later card. Pictures in one lesson
share one accent and one drawing style, so the child sees a sequence.

**Activities.** Every item has a picture, or none has. Every item the same size, line and background. The card is about 100px, but in a drag activity the picture
on it is only 40px on a phone: one object, filling the frame, on white. In a match or a sort,
the pictures differ by what they show, not by how they are drawn.

**Quizzes.**
- The picture is needed to answer, or it is not there.
- What the question is about is seen large, never as a small emoji inside a sentence (`SKILL.md`, "Pictures").
- All options of one question look alike: same size, background, accent and amount of detail. The right answer must not
  be the brightest, largest or most detailed one.
- Never tell answers apart by colour alone, unless the question is about colour.
- Wrong options are real alternatives, each clearly drawn; no trick details.
- The alt text describes the picture without giving the answer.

**Stories.** Not the calm look above: full colour and gently moving. Follow [Story pictures](#story-pictures).

**Subject cards.** Also follow [`subject-cards.md`](subject-cards.md).

## Story pictures

The owner's rule: colourful, animated pictures, because they help the child understand the story. **Never a video.** Every
story page gets one, and the cover is a still in the same colours. Draw them with [`story-art/`](story-art/); its
characters, places and movement are ready-made.

**Colour**
- A whole scene, edge to edge: sky, hills and grass, the sea, a beach, a room, night. Flat colours, no gradients.
- Every character has its own bright colour and wears it on every page of every story. The kit holds them; do not change one.
- The characters stand out from the place: different colour, dark outline (`#3D3A50`), larger than anything behind them.
- Skin, hair and clothes are natural and Bangladeshi. Give each child a different colour of clothes, so a reader can tell them apart.

**Movement**
- Move what the words say: the swing swings, the butterfly flies, the one who speaks moves their mouth. Then a little life:
  a blink, a breath, a cloud, a wave. The kit does the second part by itself.
- Slow and small. One loop is about 3 seconds and ends where it began. No flashing, no shaking, no scene change.
- What the child must count or compare keeps still: ten shells do not move.
- The first frame must tell the page alone. A child with reduced motion, and the admin panel's small pictures, may show only that.

**Meaning**
- One moment per page, the one the words tell. The faces show the feeling in the words.
- **The place gives nothing away.** No extra thing the story counts, looks for or hides: no shells on the beach of "Ten
  shells", no sea grass before Tuki finds it. No extra animals or people who are not in the words.

**How to make them**
1. Write `content/drafts/pictures/story-art/<story>.py`: `from kit import *`, then one `page("page-1", place, …things)` for
   each page and `page("cover", …, w=1600, h=1000)`. Copy the shape of one that is there.
   - Places: `meadow`, `sea`, `beach`, `room` with `window`, `clouds`, `sun`, `tree`.
   - Characters: `biped` (`moni`, `tutu`, `bholu`), `crab`, `turtle`, `dolphin`, `person`, `robot`. A `mood` sets the face:
     `smile`, `laugh`, `talk`, `sad`, `worry`, `wow`, `flat`, `sleep`, `stubborn`. A hand that holds something needs `grip=True`.
   - Movement for anything else: `turn` (rotate), `drift` (move), `lean` (sway), with a whole number of waves, `n`.
2. Compose with stills, which take seconds, and look at `sheet.png`:
   `node .claude/skills/create-content/story-art/render.mjs content/drafts/pictures/story-art/<story>.py content/drafts/pictures/story-art/<story> --still`
3. Run it again without `--still`. Each page becomes `page-N.webp`. If it says a page is too heavy, move fewer things on it.
4. In the story file: `"cover": "pictures/story-art/<story>/cover.png"`, `"picture": "pictures/story-art/<story>/page-1.webp"`.

A new character goes in the kit as one function, so the next story can use it.

## When a picture has to be made

For a textbook lesson, draw it with the kit in `content/drafts/pictures/` ([`textbook-lessons.md`](textbook-lessons.md) step 3).

`content:load` needs a real file or a media-library URL. If there is none, tell the owner what to draw, with a brief they
can hand to an illustrator or an image tool:

> *Idea:* the picture helps the child understand that …
> *Show:* one to three objects, how many, where.
> *Style:* flat simple illustration, even dark outline (#3D3A50), white and one soft [accent] only, very pale plain
> background, lots of empty space, no gradients, no shadows, no text.
> *Leave out:* anything that could mislead or decorate.
> *Alt text:* English and Bangla.

## Check

For a story, use the rules in [Story pictures](#story-pictures) in place of the colour count and the last line.

- Cover the text: does the picture still say the idea?
- Count the colours besides ink and white: one, or a reason for two.
- Shrink it to 130px wide (40px for a drag item): still clear?
- Is anything cropped at the edge?
- Could a child take any object for something else in the question? A cup on a saucer also shows a plate.
- Remove one thing. If nothing is lost, leave it out.

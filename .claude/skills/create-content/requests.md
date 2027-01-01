# From a short request to the right makers

The owner often gives only a few words: "make the next lesson", "Aesop's stories", "something on fractions for Class 3".
Work out the rest yourself. They should not have to name a skill, an agent or a step.

## 1. What is being asked

| The request | It is | Follow |
| --- | --- | --- |
| A book with no plan yet, "make a plan", "plan this book" | A content plan, no lessons | The [`plan-content`](../plan-content/SKILL.md) skill |
| A book, "continue", "next lesson" | Textbook lessons | [`textbook-lessons.md`](textbook-lessons.md) |
| A tale, a fable, a value ("honesty"), a person's life, "a story about…" | A story | "A story from a topic", below |
| A fact, a skill or a school topic | One lesson | `SKILL.md`, from step 1 |
| "Puzzle", "brain game", "challenge", "Olympiad" | A Puzzle Time lesson | A short brief, the owner's yes, then `challenge-maker` |
| "Too easy", "boring", "confusing", "more fun" | A better quiz or activity | [`update-content.md`](update-content.md), then `quiz-writer` or `challenge-maker` |
| "Review", "check", "find mistakes", or a link to look at | A review: nothing changes until they choose | The [`review-content`](../review-content/SKILL.md) skill |
| A change to something that exists | An update | [`update-content.md`](update-content.md) |

**Fill the gaps, and say how in one line.** Take the class from the request, the plan or the topic itself. For a story with no
class, choose the class it suits best and write for the youngest one that will see it. Read a misspelt name as what it plainly
means ("Eshop's story" is Aesop). Ask only when two readings would make different content, and ask one question.

**Look before making.** Search `content/drafts/`, the playbook's §4 and §5 and the content plan for the same idea. If it is
there, say so and offer to improve it or make a different one.

## 2. Who makes it

| Agent | Makes | Give it |
| --- | --- | --- |
| `story-finder` | A shortlist of real stories for a topic and class, with sources | The topic, the class, what already exists |
| `story-writer` | One story: pages, moving pictures, moral, quiz | The chosen story, its sources, class and slug |
| `lesson-writer` | One lesson, complete | Its approved brief, slug, book pages |
| `challenge-maker` | One Puzzle Time lesson, or one activity | Its brief, and what was taught before |
| `quiz-writer` | A stronger quiz for one finished lesson or story | The draft file, and what is weak |
| `content-reviewer` | A report on one lesson or story: mistakes, improvements, new wording | The link or slug, and any worry the owner has |

- **One agent for one piece, each in a fresh context.** It knows only its own file, this skill and what you tell it, so name the
  files, the class, the owner's own words and what neighbouring content already uses.
- **Several at once** for separate pieces, never two on one file. Small jobs, such as a word or one question, you do yourself.
- `quiz-writer` is a second look, not a routine step. Use it when your review finds the quiz weak.
- An agent's report is not proof. Read the file, look at the pictures and answer the questions yourself.

You do the rest, in the main session: load pieces one after another in their order, open the preview in a **front** browser tab
(animations stop in a background one), go through all of it in English and Bangla, or in its one language for a Bangla or English textbook lesson (a story has no preview link: read it in the admin panel, under Stories), fix, and hand over as `SKILL.md` step 7.
Only the owner publishes.

## 3. A story from a topic

**"Make the next story" for a class with a story plan** (`content-doc/class-1-stories/`): the status command names it, and `stories.md` there says what
happens. Once the plan is approved, skip steps 1, 2 and 5: check an old tale in a second source, then give its entry and the rules in `plan.md` to
`story-writer`, with the slug from the plan and the file name the command prints.

1. **Find.** Run `story-finder`. If the owner named one exact story, still run it, for that story's sources and versions.
2. **Choose** the best one yourself and go on. Tell the owner which and why, in two lines, and name the next two. They review
   the draft, so do not stop to ask. Stop only if nothing fits the class, or the best one needs a fact nobody could check.
   Asked for "stories", make one first; make the others once they like it.
3. **Write.** Give `story-writer` the choice and its sources.
4. **Review** it against "Did the child learn from it?" below, load it, and read it in both languages.
5. **Add it** to the table in the playbook's §5, so it is not made twice.

**Old stories are free to retell; a modern book's words and pictures are not.** Take only what happens, and tell it new, for a
child in Bangladesh. Soften what frightens: nobody is eaten, hurt or left with no way back. If a tale only works by being cruel,
or by laughing at someone, choose another.

## Did the child learn from it?

Ask these in order: all five from Class 2 up, the first four for Class 1. The app accepts three, so an older story with three still
loads; bring it up to this when its quiz is next changed.

| # | It checks | Ask | Not this |
| --- | --- | --- | --- |
| 1 | They followed it | Something that matters to the story | The colour of a hat |
| 2 | They hold the order | What came first, or what happened because of it | A page number |
| 3 | They understand someone | Why did he do that? How did she feel then? | A word that is on the page |
| 4 | They can use the idea | A **new** place, not in the story: school, home, a game | "What does the story teach?" |
| 5 | They think further | What if he had not waited? Who else was right? | A second answer that could also be right |

- In question 4 every choice is something a real child might do. When one choice is nice and two are nasty, a child who never
  read the story still gets it right, and it checks nothing.
- Test it: could someone answer without the story? For 1, 2, 3 and 5, that question must change.
- Use pictures for the order, and for how someone feels, so a child who cannot read yet can show what they know.
- A story's quiz is practice: the app keeps no score of it. If the owner wants a value or idea taught and recorded, offer a lesson
  that goes with the story.

## When no agent or page fits

If the same kind of work comes up twice and nothing here covers it, add a page to this skill, or an agent in `.claude/agents/` with
one clear job, and add it to the tables above. Tell the owner. Do not add one for a single request.

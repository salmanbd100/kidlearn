# 51 — Parents List and Class Progress in the Admin Panel

> **Status:** scope approved 2026-12-29.
> **Requirement IDs:** FR-CMS-07, FR-CMS-08, FR-AUTH-03, NFR-SAFE-02, NFR-SAFE-06.

## Why

The owner wants to see who uses KidLearn (parents and their children) and how each class is progressing in
each subject. Until now the admin panel held no family records and showed four platform totals.

**Goals**

- A searchable, paged list of parents, each with their children.
- Progress for Class 1–5, broken down by subject, as totals.

**Non-goals:** a named child's progress, date ranges, exports, editing or deleting a family from the CMS.

**Must never happen:** a non-admin reads either endpoint; a child is shown to an admin before their parent has
agreed to text that says so; a search for a family reaches a log line; a class total
is small enough to be one child's progress.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. Families list, progress as class and subject totals** | Answers both requests with the least data about each child | **Chosen by the owner** |
| B. The same, plus each named child's progress by subject | Shows who is stuck, but opens every child's record to every admin | Rejected |
| C. Totals only, no list | Needs no change to what parents were promised, but does not list families | Rejected |

## What changes for parents

NFR-SAFE-02, the parent guide and the consent text said only the parent could see a child's profile. They now
name administrators, and `CONSENT_VERSION` becomes `2026-12-v3`. Every parent is asked to agree again; until
they do, `requireConsent` refuses their children's progress, as with any bump.

**A child is withheld from the admin list until their parent has accepted the current text.** The parent's row
still appears, with a count of children and no names. The filter is in the query, and it covers search too, so
typing a child's name cannot confirm that a withheld child exists.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/admin/parents?q=&limit=&before=` | `{ parents, total, nextCursor }`. A parent is `id`, `name`, `email`, `joinedAt`, `hasCurrentConsent`, `childCount` and `children` (`id`, `firstName`, `gradeLevel`). Newest first |
| `GET /api/admin/analytics/progress` | `{ classes, generatedAt }`. All five classes, each with its number of children, `isWithheld` and, per subject, `lessons`, `isWithheld`, `childrenStarted`, `lessonsCompleted`, `percent`, `averageScore` and `isAverageScoreWithheld` |

- A class counts children by their **current** class, and lessons by the same visibility rule the child's own
  screens use (`visibleLessonWhere`), so the figures agree with the parent dashboard.
- `percent` is completions ÷ (children × lessons), and `null` for a class with no children.
- `averageScore` is the mean of the best quiz score per child and lesson, and `null` before any quiz.
- The query string of `/api/admin/parents` is redacted from the request log.

- **A class with one to four children is withheld** (`isWithheld: true`, no subjects). Totals over so few would
  describe a particular child, and the consent text says the team never sees how a child is doing. Chosen by the
  owner over a softer promise. The threshold is `MIN_CHILDREN_FOR_CLASS_PROGRESS` in `@kidlearn/types`.
- **The same limit applies to each subject.** When one to four children have started it, its figures are `null`
  and its own `isWithheld` is `true`: in a class of thirty, one starter's average is still that child's score.
  When enough have started but one to four have a quiz score, only the average is withheld
  (`isAverageScoreWithheld`).
- **Only children whose parent has accepted the current text are counted**, as in the parents list, because
  earlier texts said progress was visible only to the parent. Just after release the totals start near zero and
  fill in as parents agree.
- `nextCursor` is a position (joining date and id), not a row, so a parent deleting their account between two
  pages does not end the list early.

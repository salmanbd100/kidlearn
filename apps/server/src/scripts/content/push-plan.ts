import { isDeepStrictEqual } from "node:util";
import type { ContentStatus } from "@kidlearn/db";
import { isDeliveryUrl } from "../../modules/admin/media/media.service.js";
import type {
  ActivityFields,
  ContentSnapshot,
  Entry,
  LessonFields,
  MediaFields,
  QuizFields,
  StoryFields,
  SubjectFields,
  TopicFields,
} from "./content-snapshot.js";

export interface Change<TFields> {
  isNew: boolean;
  /** The row's id in production: the local one when it is new there. */
  id: string;
  key: string;
  label: string;
  /** The local row's own time, written to production so a later edit there shows as newer. */
  updatedAt: Date;
  fields: TFields;
  /** What differs, for the preview. Empty when new. */
  changed: string[];
  isEditedInProduction: boolean;
}

export interface PushPlan {
  subjects: Change<SubjectFields>[];
  topics: Change<TopicFields>[];
  activities: Change<ActivityFields>[];
  quizzes: Change<QuizFields>[];
  lessons: Change<LessonFields>[];
  stories: Change<StoryFields>[];
  /** Files the changes above use that production's library does not list yet. */
  media: MediaFields[];
  skipped: { label: string; reasons: string[] }[];
  notes: string[];
  onlyInProduction: string[];
  unpublished: string[];
}

export function planPush(
  local: ContentSnapshot,
  target: ContentSnapshot,
): PushPlan {
  const production = followRenames(local, target);
  const skipped: PushPlan["skipped"] = [];
  const notes: string[] = [];
  const library = new Map(local.media.map((asset) => [asset.url, asset]));

  const accept = <TFields>(
    kind: string,
    entries: readonly Entry<TFields>[],
    findReasons: (entry: Entry<TFields>) => string[],
  ) =>
    entries.filter((entry) => {
      if (entry.status !== "published") return false;
      const reasons = findReasons(entry);
      if (reasons.length === 0) return true;
      skipped.push({ label: `${kind} ${entry.key}`, reasons });
      return false;
    });

  const lessons = accept("lesson", local.lessons, (lesson) =>
    findLessonReasons(lesson, local, production, library),
  );
  const stories = accept("story", local.stories, (story) => [
    ...findSlugConflict(story, production.stories),
    ...findMediaReasons(collectUrls(story.fields), library),
  ]);

  const used = (
    entries: readonly Entry<unknown>[],
    keys: readonly (string | null)[],
  ) => {
    const wanted = new Set(keys);
    return entries.filter((entry) => wanted.has(entry.key));
  };
  const topicKeys = lessons.map((lesson) => lesson.fields.topic);
  const topics = used(local.topics, topicKeys) as typeof local.topics;
  const subjects = used(
    local.subjects,
    topics.map((topic) => topic.fields.subject),
  ) as typeof local.subjects;
  const plan: PushPlan = {
    subjects: diff(
      subjects.map((subject) =>
        keepProductionMascot(subject, production, notes),
      ),
      production.subjects,
      { matchBy: "idThenKey" },
    ),
    topics: diff(topics, production.topics, { matchBy: "idThenKey" }),
    activities: diff(
      used(
        local.activities,
        lessons.map((lesson) => lesson.fields.activityId),
      ) as typeof local.activities,
      production.activities,
      { label: (one) => labelOfPart(one.id, "activityId", lessons) },
    ),
    quizzes: diff(
      used(
        local.quizzes,
        lessons.map((lesson) => lesson.fields.quizId),
      ) as typeof local.quizzes,
      production.quizzes,
      {
        label: (one) => labelOfPart(one.id, "quizId", lessons),
        describe: describeQuizChange,
      },
    ),
    lessons: diff(lessons, production.lessons, { matchBy: "id" }),
    stories: diff(stories, production.stories, { matchBy: "id" }),
    media: [],
    skipped,
    notes,
    onlyInProduction: [
      ...findOnlyInProduction("lesson", local.lessons, production.lessons),
      ...findOnlyInProduction("story", local.stories, production.stories),
    ],
    unpublished: [
      ...findUnfinished("lesson", local.lessons),
      ...findUnfinished("story", local.stories),
    ],
  };
  plan.media = findNewMedia(plan, library, production);
  for (const [kind, changes] of [
    ["subject", plan.subjects],
    ["topic", plan.topics],
  ] as const) {
    for (const { key, changed } of changes) {
      if (!changed.includes("slug")) continue;
      notes.push(
        `${kind} ${key} is renamed: a badge in production whose rule names the old slug must be changed there by hand`,
      );
    }
  }
  return plan;
}

/** Rewrites production's addresses as if this push's renames were done, so a renamed subject does not make everything under it look new. */
function followRenames(
  local: ContentSnapshot,
  production: ContentSnapshot,
): ContentSnapshot {
  const newSlugOf = new Map(
    production.subjects.map(({ id, key }) => [
      key,
      local.subjects.find((one) => one.id === id)?.key ?? key,
    ]),
  );
  const topics = production.topics.map((topic) => {
    const subject = newSlugOf.get(topic.fields.subject) ?? topic.fields.subject;
    return {
      ...topic,
      key: `${subject}/${topic.fields.slug}`,
      fields: { ...topic.fields, subject },
    };
  });
  const newTopicOf = new Map(
    production.topics.map(({ id, key }, index) => [
      key,
      local.topics.find((one) => one.id === id)?.key ??
        topics[index]?.key ??
        key,
    ]),
  );
  const lessons = production.lessons.map((lesson) => {
    const topic = newTopicOf.get(lesson.fields.topic) ?? lesson.fields.topic;
    return {
      ...lesson,
      key: `${topic}/${lesson.fields.slug}`,
      fields: { ...lesson.fields, topic },
    };
  });
  return { ...production, topics, lessons };
}

function findLessonReasons(
  lesson: Entry<LessonFields>,
  local: ContentSnapshot,
  production: ContentSnapshot,
  library: ReadonlyMap<string, MediaFields>,
): string[] {
  const { fields } = lesson;
  const topic = local.topics.find((one) => one.key === fields.topic);
  const activity = local.activities.find((one) => one.id === fields.activityId);
  const quiz = local.quizzes.find((one) => one.id === fields.quizId);
  const subject = local.subjects.find(
    (one) => one.key === topic?.fields.subject,
  );

  return [
    ...findUnpublished(local, {
      topic: fields.topic,
      subject: topic?.fields.subject,
    }),
    ...[
      { label: "its activity", status: activity?.status },
      { label: "its quiz", status: quiz?.status },
    ].flatMap(({ label, status }) => reasonUnlessPublished(label, status)),
    ...findNameConflict("its subject", subject, local, production, "subjects"),
    ...findNameConflict("its topic", topic, local, production, "topics"),
    ...findSlugConflict(lesson, production.lessons),
    ...findAnsweredRemovals(quiz, production),
    ...findMediaReasons(
      collectUrls([fields, activity?.fields, quiz?.fields]),
      library,
    ),
  ];
}

function reasonUnlessPublished(
  label: string,
  status: ContentStatus | undefined,
): string[] {
  return status === undefined || status === "published"
    ? []
    : [`${label} is ${status} here, not published`];
}

function findUnpublished(
  local: ContentSnapshot,
  keys: { topic: string; subject: string | undefined },
): string[] {
  const statusOf = (
    entries: readonly Entry<unknown>[],
    key: string | undefined,
  ) => entries.find((one) => one.key === key)?.status;
  return [
    ...reasonUnlessPublished(
      "its subject",
      statusOf(local.subjects, keys.subject),
    ),
    ...reasonUnlessPublished("its topic", statusOf(local.topics, keys.topic)),
  ];
}

/** Children's progress hangs off the id, so taking over another row's address would mix two lessons' histories. */
function findSlugConflict(
  entry: Entry<unknown>,
  production: readonly Entry<unknown>[],
): string[] {
  return production.some((one) => one.key === entry.key && one.id !== entry.id)
    ? [
        "production already has a different one at this address — rename or delete one of them",
      ]
    : [];
}

/** The id first: after a rename it still names the same row. Then the slug, as each database may have been seeded separately. */
function findLive<TFields>(
  entry: Entry<TFields>,
  production: readonly Entry<TFields>[],
): Entry<TFields> | undefined {
  return (
    production.find((one) => one.id === entry.id) ??
    production.find((one) => one.key === entry.key)
  );
}

/** A new name that another production row still holds would break its unique slug and stop the whole push. */
function findNameConflict(
  label: string,
  entry: Entry<unknown> | undefined,
  local: ContentSnapshot,
  production: ContentSnapshot,
  kind: "subjects" | "topics",
): string[] {
  if (entry === undefined) return [];
  const holder = production[kind].find((one) => one.key === entry.key);
  if (holder === undefined || holder.id === entry.id) return [];
  const isRenamedOntoIt = production[kind].some((one) => one.id === entry.id);
  const isAnotherRowHere = local[kind].some((one) => one.id === holder.id);
  return isRenamedOntoIt || isAnotherRowHere
    ? [
        `${label}: production already has a different one at this address — rename or delete one of them`,
      ]
    : [];
}

function findAnsweredRemovals(
  quiz: Entry<QuizFields> | undefined,
  production: ContentSnapshot,
): string[] {
  if (quiz === undefined) return [];
  const live = production.quizzes.find((one) => one.id === quiz.id);
  const kept = new Set(quiz.fields.questions.map((one) => one.id));
  const answered =
    live?.fields.questions.filter(
      (one) => !kept.has(one.id) && production.answeredQuestionIds.has(one.id),
    ).length ?? 0;
  return answered === 0
    ? []
    : [
        `${answered} question${answered === 1 ? "" : "s"} removed here ${answered === 1 ? "has" : "have"} been answered by children in production — reword instead of removing`,
      ];
}

function findMediaReasons(
  urls: ReadonlySet<string>,
  library: ReadonlyMap<string, MediaFields>,
): string[] {
  return [...urls].flatMap((url) => {
    if (!isDeliveryUrl(url)) return [`${url} is not on our Cloudinary`];
    return library.has(url) ? [] : [`${url} is not in the media library here`];
  });
}

const MEDIA_KEYS = new Set([
  "url",
  "cover",
  "picture",
  "audio",
  "introAudio",
  "titleAudio",
  "moralAudio",
]);

/** Every file a row points at, whether through a media column or from inside a payload. */
function collectUrls(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, into);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      if (typeof child === "string") {
        if (MEDIA_KEYS.has(key)) into.add(child);
      } else if (key === "promptAudio" || key === "audio") {
        // Language to URL here; language to an asset reference inside a payload.
        for (const one of Object.values(child ?? {})) {
          if (typeof one === "string") into.add(one);
          else collectUrls(one, into);
        }
      } else {
        collectUrls(child, into);
      }
    }
  }
  return into;
}

/** The development mascots are files in the web app, not on Cloudinary; one must not hold back a whole subject's lessons. */
function keepProductionMascot(
  subject: Entry<SubjectFields>,
  production: ContentSnapshot,
  notes: string[],
): Entry<SubjectFields> {
  const { mascot } = subject.fields;
  if (mascot === null || isDeliveryUrl(mascot)) return subject;
  const live = findLive(subject, production.subjects);
  notes.push(
    `subject ${subject.key}: its character here is not on our Cloudinary, so production ${live?.fields.mascot ? "keeps its own" : "gets none"}`,
  );
  return {
    ...subject,
    fields: { ...subject.fields, mascot: live?.fields.mascot ?? null },
  };
}

function diff<TFields extends object>(
  wanted: readonly Entry<TFields>[],
  production: readonly Entry<TFields>[],
  {
    matchBy = "key",
    label = (entry) => entry.key,
    describe = describeChange,
  }: {
    matchBy?: "key" | "id" | "idThenKey";
    label?: (entry: Entry<TFields>) => string;
    describe?: (before: TFields, after: TFields) => string[];
  } = {},
): Change<TFields>[] {
  return wanted.flatMap((entry): Change<TFields>[] => {
    const live =
      matchBy === "idThenKey"
        ? findLive(entry, production)
        : production.find((one) => one[matchBy] === entry[matchBy]);
    const shared = {
      key: entry.key,
      label: label(entry),
      updatedAt: entry.updatedAt,
      fields: entry.fields,
    };
    if (live === undefined) {
      return [
        {
          ...shared,
          id: entry.id,
          isNew: true,
          changed: [],
          isEditedInProduction: false,
        },
      ];
    }
    const changed = [
      ...describe(live.fields, entry.fields),
      ...(live.status === "published"
        ? []
        : [`status, now ${live.status} there`]),
    ];
    if (changed.length === 0) return [];
    return [
      {
        ...shared,
        id: live.id,
        isNew: false,
        changed,
        isEditedInProduction: wasEditedInProduction(entry, live),
      },
    ];
  });
}

/**
 * A push writes no `updatedBy` and the local row's own `updatedAt`, so either one moving on is a hand edit. Subjects
 * and topics are matched by slug and may have been seeded separately, so for them only `updatedBy` counts.
 */
function wasEditedInProduction(
  entry: Entry<unknown>,
  live: Entry<unknown>,
): boolean {
  if (live.updatedBy !== null) return true;
  return entry.id === live.id && live.updatedAt > entry.updatedAt;
}

const FIELD_LABELS: Record<string, string> = {
  activityId: "which activity",
  conceptsIntroduced: "concepts",
  definition: "content",
  explainer: "cards",
  mascot: "character",
  palette: "colours",
  gradeLevels: "classes",
  promptAudio: "audio",
  quizId: "which quiz",
  sortOrder: "position",
  translations: "text",
};

function describeChange<TFields extends object>(
  before: TFields,
  after: TFields,
): string[] {
  // Cast: `Object.keys` answers `string[]`; these are the keys of `after` itself.
  return (Object.keys(after) as (keyof TFields & string)[])
    .filter((key) => !isDeepStrictEqual(before[key], after[key]))
    .map((key) => FIELD_LABELS[key] ?? key);
}

function describeQuizChange(before: QuizFields, after: QuizFields): string[] {
  const old = new Map(before.questions.map((one) => [one.id, one]));
  const kept = after.questions.filter((one) => old.has(one.id));
  const counts = [
    [after.questions.length - kept.length, "added"],
    [
      kept.filter((one) => !isDeepStrictEqual(one, old.get(one.id))).length,
      "changed",
    ],
    [before.questions.length - kept.length, "removed"],
  ] as const;
  const changes = counts
    .filter(([count]) => count > 0)
    .map(
      ([count, verb]) => `${count} question${count === 1 ? "" : "s"} ${verb}`,
    );
  const isReordered = !isDeepStrictEqual(
    before.questions
      .filter((one) => kept.some(({ id }) => id === one.id))
      .map((one) => one.id),
    kept.map((one) => one.id),
  );
  return [
    ...(before.title === after.title ? [] : ["title"]),
    ...changes,
    ...(isReordered ? ["question order"] : []),
  ];
}

function labelOfPart(
  id: string,
  field: "activityId" | "quizId",
  lessons: readonly Entry<LessonFields>[],
): string {
  const owner = lessons.find((lesson) => lesson.fields[field] === id);
  return owner?.key ?? id;
}

function findOnlyInProduction(
  kind: string,
  local: readonly Entry<unknown>[],
  production: readonly Entry<unknown>[],
): string[] {
  const ids = new Set(local.map((entry) => entry.id));
  return production
    .filter((entry) => !ids.has(entry.id))
    .map((entry) => `${kind} ${entry.key}`);
}

function findUnfinished(
  kind: string,
  local: readonly Entry<unknown>[],
): string[] {
  return local
    .filter((entry) => entry.status !== "published")
    .map((entry) => `${kind} ${entry.key}`);
}

function findNewMedia(
  plan: PushPlan,
  library: ReadonlyMap<string, MediaFields>,
  production: ContentSnapshot,
): MediaFields[] {
  const urls = collectUrls(
    [...plan.activities, ...plan.quizzes, ...plan.lessons, ...plan.stories].map(
      (change) => change.fields,
    ),
  );
  for (const { fields } of plan.subjects) {
    if (fields.mascot !== null) urls.add(fields.mascot);
  }
  const live = new Set(production.media.map((asset) => asset.url));
  return [...urls].flatMap((url) => {
    const asset = library.get(url);
    return asset === undefined || live.has(url) ? [] : [asset];
  });
}

export function countChanges(plan: PushPlan): number {
  return (
    plan.subjects.length +
    plan.topics.length +
    plan.activities.length +
    plan.quizzes.length +
    plan.lessons.length +
    plan.stories.length
  );
}

export function renderPlan(plan: PushPlan): string {
  const lines: string[] = [];
  const section = (title: string, rows: readonly string[]) => {
    if (rows.length > 0)
      lines.push(title, ...rows.map((row) => `  ${row}`), "");
  };
  const describe = (change: Change<unknown>) =>
    change.isNew
      ? `+ ${change.label}`
      : `~ ${change.label}: ${change.changed.join(", ")}${change.isEditedInProduction ? "  (!) edited in production — this push overwrites that edit" : ""}`;

  section("Subjects", plan.subjects.map(describe));
  section("Topics", plan.topics.map(describe));
  section("Lessons", plan.lessons.map(describe));
  section("Activities", plan.activities.map(describe));
  section("Quizzes", plan.quizzes.map(describe));
  section("Stories", plan.stories.map(describe));
  section(
    "Skipped",
    plan.skipped.flatMap(({ label, reasons }) => [
      label,
      ...reasons.map((reason) => `    ${reason}`),
    ]),
  );
  section("Notes", plan.notes);
  section("Not published here, so not sent", plan.unpublished);
  section("Only in production, left alone", plan.onlyInProduction);

  const count = countChanges(plan);
  lines.push(
    count === 0
      ? "Nothing to send: production already matches."
      : `${count} change${count === 1 ? "" : "s"} to send.`,
  );
  return lines.join("\n");
}

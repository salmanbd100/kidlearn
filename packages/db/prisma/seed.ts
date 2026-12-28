import { validDragDrop, validMcq, validPictureSelect } from "@kidlearn/types";
import { type Prisma, PrismaClient } from "@prisma/client";
import {
  RETIRED_BADGE_SLUGS,
  RETIRED_SUBJECT_SLUGS,
  SUBJECTS,
} from "./curriculum.js";
import { explainerFor } from "./explainers.js";
import { seedJourney } from "./journey.js";
import { seedStories } from "./seed-stories.js";

const prisma = new PrismaClient();

const DEV_PARENT_EMAIL = "dev-parent@kidlearn.local";
const DEV_PARENT_USER_ID = "dev-user-parent";

/**
 * Fixtures are typed as Zod-inferred interfaces, which lack the index signature Prisma's `InputJsonValue` requires;
 * a `JSON.stringify` round-trip yields the same value in an accepted type, a real conversion rather than a cast.
 */
function asJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/** Creates missing names only, so a name corrected in the CMS survives a re-seed; `overwrite` is for a one-off upgrade. */
async function seedNames(
  rows: {
    world?: string;
    subject?: string;
    topic?: string;
    en: string;
    bn: string;
  }[],
  { overwrite = false }: { overwrite?: boolean } = {},
): Promise<void> {
  for (const row of rows) {
    for (const language of ["en", "bn"] as const) {
      const name = row[language];
      const update = overwrite ? { name } : {};
      if (row.world !== undefined) {
        await prisma.worldTranslation.upsert({
          where: { worldId_language: { worldId: row.world, language } },
          update,
          create: { worldId: row.world, language, name },
        });
      }
      if (row.subject !== undefined) {
        await prisma.subjectTranslation.upsert({
          where: { subjectId_language: { subjectId: row.subject, language } },
          update,
          create: { subjectId: row.subject, language, name },
        });
      }
      if (row.topic !== undefined) {
        await prisma.topicTranslation.upsert({
          where: { topicId_language: { topicId: row.topic, language } },
          update,
          create: { topicId: row.topic, language, name },
        });
      }
    }
  }
}

async function seedCurriculum(): Promise<void> {
  // `mathematics` and `science` predate Class 1–5 and carry the old name and class range. They are upgraded once, while
  // a retired subject is still live; after that they belong to the CMS and a re-seed leaves them alone.
  const isPreNctb =
    (await prisma.subject.count({
      where: {
        slug: { in: RETIRED_SUBJECT_SLUGS },
        status: { not: "archived" },
      },
    })) > 0;

  for (const [index, subject] of SUBJECTS.entries()) {
    const fields = {
      name: subject.en,
      sortOrder: index + 1,
      gradeLevels: subject.gradeLevels,
    };
    const { id: subjectId } = await prisma.subject.upsert({
      where: { slug: subject.slug },
      update: isPreNctb ? fields : {},
      create: { slug: subject.slug, status: "published", ...fields },
    });
    await seedNames([{ subject: subjectId, en: subject.en, bn: subject.bn }], {
      overwrite: isPreNctb,
    });

    for (const [topicIndex, topic] of subject.topics.entries()) {
      const { id: topicId } = await prisma.topic.upsert({
        where: { subjectId_slug: { subjectId, slug: topic.slug } },
        update: {},
        create: {
          subjectId,
          slug: topic.slug,
          name: topic.en,
          sortOrder: topicIndex + 1,
          gradeLevels: topic.gradeLevels,
          status: "published",
        },
      });
      await seedNames([{ topic: topicId, en: topic.en, bn: topic.bn }]);
    }
  }

  // Last, because it ends the upgrade above: a run that fails earlier is upgraded again by the next one.
  // `updateMany`, not an upsert: a fresh database has nothing to retire and should not gain archived rows.
  await prisma.subject.updateMany({
    where: { slug: { in: RETIRED_SUBJECT_SLUGS } },
    data: { status: "archived" },
  });
}

/** Structure a production database needs before the admin CMS can add lessons: worlds, subjects, characters, badges. */
async function seedReference() {
  const jungle = await prisma.world.upsert({
    where: { slug: "jungle" },
    update: {},
    create: {
      slug: "jungle",
      name: "Jungle World",
      status: "published",
      palette: { primary: "#2E7D32", secondary: "#FDD835", bg: "#E8F5E9" },
    },
  });

  const ocean = await prisma.world.upsert({
    where: { slug: "ocean" },
    update: {},
    create: {
      slug: "ocean",
      name: "Ocean World",
      status: "published",
      palette: { primary: "#0277BD", secondary: "#80DEEA", bg: "#E1F5FE" },
    },
  });

  const space = await prisma.world.upsert({
    where: { slug: "space" },
    update: {},
    create: {
      slug: "space",
      name: "Space World",
      status: "published",
      palette: { primary: "#4527A0", secondary: "#FFD54F", bg: "#EDE7F6" },
    },
  });

  await seedNames([
    { world: jungle.id, en: "Jungle World", bn: "জঙ্গল জগৎ" },
    { world: ocean.id, en: "Ocean World", bn: "সমুদ্র জগৎ" },
    { world: space.id, en: "Space World", bn: "মহাকাশ জগৎ" },
  ]);

  await seedCurriculum();

  const characterLion = await prisma.character.upsert({
    where: { slug: "leo-the-lion" },
    update: {},
    create: {
      slug: "leo-the-lion",
      name: "Leo the Lion",
      isDefault: true,
      status: "published",
      unlockRule: {},
    },
  });

  // The picker offers every published `isDefault` character; Leo alone gave no choice (FR-PROF-02).
  const STARTER_CHARACTERS = [
    { slug: "ellie-the-elephant", name: "Ellie the Elephant" },
    { slug: "tara-the-turtle", name: "Tara the Turtle" },
    { slug: "bella-the-butterfly", name: "Bella the Butterfly" },
    { slug: "dara-the-dolphin", name: "Dara the Dolphin" },
    { slug: "ollie-the-owl", name: "Ollie the Owl" },
  ];

  for (const { slug, name } of STARTER_CHARACTERS) {
    await prisma.character.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        name,
        isDefault: true,
        status: "published",
        unlockRule: {},
      },
    });
  }

  // `isDefault: false` with a real `unlockRule`: shown as locked silhouettes until the child's ledger meets the criteria.
  const UNLOCKABLE_CHARACTERS = [
    {
      slug: "mia-the-monkey",
      name: "Mia the Monkey",
      unlockRule: { stars: 10 },
    },
    {
      slug: "ollie-the-octopus",
      name: "Ollie the Octopus",
      unlockRule: { coins: 50 },
    },
    {
      slug: "zara-the-zebra",
      name: "Zara the Zebra",
      unlockRule: { badges: 2 },
    },
  ];

  for (const { slug, name, unlockRule } of UNLOCKABLE_CHARACTERS) {
    await prisma.character.upsert({
      where: { slug },
      update: { unlockRule, isDefault: false },
      create: { slug, name, isDefault: false, status: "published", unlockRule },
    });
  }

  const SUBJECT_BADGES = [
    { slug: "bangla-reader", name: "Bangla Reader", subject: "bangla" },
    { slug: "english-explorer", name: "English Explorer", subject: "english" },
    { slug: "math-champion", name: "Math Champion", subject: "mathematics" },
    { slug: "science-star", name: "Science Star", subject: "science" },
  ].map(({ slug, name, subject }) => ({
    slug,
    name,
    description: `Complete every ${SUBJECTS.find((one) => one.slug === subject)?.en} lesson in your class`,
    ruleType: "lessons_completed_in_subject",
    rule: { subjectSlug: subject, count: "all" },
  }));

  /** The FR-GAM-04 set. The rule, and the description that states it, are owned on update, unlike most upserts here. */
  const MVP_BADGES = [
    ...SUBJECT_BADGES,
    {
      slug: "reading-star",
      name: "Reading Star",
      description: "Finish 10 stories",
      ruleType: "stories_completed",
      rule: { count: 10 },
    },
    {
      slug: "streak-starter",
      name: "Streak Starter",
      description: "Learn 3 days in a row",
      ruleType: "streak_days",
      rule: { days: 3 },
    },
    {
      slug: "week-warrior",
      name: "Week Warrior",
      description: "Learn 7 days in a row",
      ruleType: "streak_days",
      rule: { days: 7 },
    },
  ];

  for (const badge of MVP_BADGES) {
    await prisma.badge.upsert({
      where: { slug: badge.slug },
      update: {
        description: badge.description,
        ruleType: badge.ruleType,
        rule: badge.rule,
      },
      create: { ...badge, status: "published" },
    });
  }

  await prisma.badge.updateMany({
    where: { slug: { in: RETIRED_BADGE_SLUGS } },
    data: { status: "archived" },
  });

  return { jungle, characterLion };
}

/**
 * Moves dev lessons seeded before spec 42 under their NCTB topic. Creating them afresh would fail (`Lesson.quizId` is
 * unique and the old row holds the quiz), and moving the row keeps the progress recorded on it.
 */
async function adoptPreNctbLessons(): Promise<void> {
  const MOVES = [
    { fromSubject: "language", from: "alphabet", to: "english-letters-sounds" },
    {
      fromSubject: "science",
      from: "ocean-life",
      to: "math-numbers",
      lesson: "count-the-fish",
    },
    {
      fromSubject: "science",
      from: "ocean-life",
      to: "math-shapes-measure",
      lesson: "meet-the-dolphin",
    },
  ];

  for (const { fromSubject, from, to, lesson } of MOVES) {
    const target = await prisma.topic.findFirstOrThrow({
      where: { slug: to },
      select: { id: true, lessons: { select: { slug: true } } },
    });
    // A pre-spec-42 branch's seed recreates `letter-a` in the old topic; moving that copy would break `(topicId, slug)`.
    const taken = target.lessons.map((existing) => existing.slug);
    await prisma.lesson.updateMany({
      where: {
        topic: { slug: from, subject: { slug: fromSubject } },
        slug: {
          notIn: taken,
          ...(lesson === undefined ? {} : { equals: lesson }),
        },
      },
      data: { topicId: target.id },
    });
  }

  // Emptied by the moves above, and `science` is still published, so its old topic would linger in the CMS.
  await prisma.topic.updateMany({
    where: { slug: "ocean-life", subject: { slug: "science" } },
    data: { status: "archived" },
  });
}

/** Dev parent, sample lessons and stories. Their media lives in the gitignored `apps/web/public/dev` and on placeholder hosts, so none of it may reach a deployed database. */
async function seedDevFixtures({
  jungle,
  characterLion,
}: Awaited<ReturnType<typeof seedReference>>) {
  await adoptPreNctbLessons();
  const lettersTopic = await prisma.topic.findFirstOrThrow({
    where: { slug: "english-letters-sounds", subject: { slug: "english" } },
    select: { id: true },
  });

  // No `account` row on purpose, so this parent cannot sign in; it only satisfies the FK for local fixtures.
  const devUser = await prisma.user.upsert({
    where: { id: DEV_PARENT_USER_ID },
    update: {},
    create: {
      id: DEV_PARENT_USER_ID,
      email: DEV_PARENT_EMAIL,
      name: "Dev Parent",
      emailVerified: true,
    },
  });

  const parent = await prisma.parent.upsert({
    where: { email: DEV_PARENT_EMAIL },
    update: {},
    create: {
      userId: devUser.id,
      googleId: "dev-google-id",
      email: DEV_PARENT_EMAIL,
      name: "Dev Parent",
      consentGivenAt: new Date(),
      consentVersion: "dev-1",
    },
  });

  await prisma.childProfile.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      firstName: "Ava",
      age: 6,
      gradeLevel: "CLASS_1",
      preferredLanguage: "en",
      readAloud: true,
      parentId: parent.id,
    },
  });

  /** Owned on update too: the `weekly_report_concepts` backfill leaves an empty array, so `update: {}` would leave demo lessons teaching nothing. */
  const lessonA = await prisma.lesson.upsert({
    where: { topicId_slug: { topicId: lettersTopic.id, slug: "letter-a" } },
    update: { conceptsIntroduced: ["letter:A", "word:apple", "word:ant"] },
    create: {
      slug: "letter-a",
      title: "Letter A",
      sortOrder: 1,
      gradeLevels: ["CLASS_1"],
      status: "draft",
      topicId: lettersTopic.id,
      worldId: jungle.id,
      conceptsIntroduced: ["letter:A", "word:apple", "word:ant"],
    },
  });

  /** The one field this seed asserts on update as well as create. */
  await prisma.lessonTranslation.upsert({
    where: { lessonId_language: { lessonId: lessonA.id, language: "en" } },
    update: { title: "Letter A" },
    create: {
      lessonId: lessonA.id,
      language: "en",
      title: "Letter A",
      introScript: "Hello! Today we are going to learn about the letter A!",
    },
  });

  await prisma.lessonTranslation.upsert({
    where: { lessonId_language: { lessonId: lessonA.id, language: "bn" } },
    update: { title: "অক্ষর A" },
    create: {
      lessonId: lessonA.id,
      language: "bn",
      title: "অক্ষর A",
      introScript: "হ্যালো! আজ আমরা A অক্ষর সম্পর্কে শিখব!",
    },
  });

  const letterAActivity = await prisma.activity.upsert({
    where: { id: "00000000-0000-0000-0000-000000000101" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000101",
      type: "drag_drop",
      status: "published",
      definition: {
        version: 1,
        prompt: "Match the letter!",
        items: [
          {
            id: "apple",
            imageUrl: "https://placehold.co/200x200?text=Apple",
            target: "A",
          },
        ],
        targets: [{ id: "A", label: "A" }],
      },
    },
  });

  const letterAQuiz = await prisma.quiz.upsert({
    where: { id: "00000000-0000-0000-0000-000000000201" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000201",
      title: "Letter A Quiz",
      status: "published",
    },
  });

  await prisma.quizQuestion.upsert({
    where: { id: "00000000-0000-0000-0000-000000000202" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000202",
      quizId: letterAQuiz.id,
      format: "mcq",
      sortOrder: 1,
      definition: {
        version: 1,
        prompt: "Which letter is this?",
        options: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        correctOptionId: "a",
      },
    },
  });

  await prisma.quizQuestion.upsert({
    where: { id: "00000000-0000-0000-0000-000000000203" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000203",
      quizId: letterAQuiz.id,
      format: "picture_select",
      sortOrder: 2,
      definition: {
        version: 1,
        prompt: "Select the picture that starts with A",
        options: [
          { id: "apple", imageUrl: "https://placehold.co/200x200?text=Apple" },
          { id: "ball", imageUrl: "https://placehold.co/200x200?text=Ball" },
        ],
        correctOptionId: "apple",
      },
    },
  });

  await prisma.quizQuestion.upsert({
    where: { id: "00000000-0000-0000-0000-000000000204" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000204",
      quizId: letterAQuiz.id,
      format: "mcq",
      sortOrder: 3,
      definition: {
        version: 1,
        prompt: "What sound does the letter 'A' make?",
        options: [
          { id: "apple", label: "Apple" },
          { id: "cat", label: "cat" },
        ],
        correctOptionId: "apple",
      },
    },
  });

  await prisma.lesson.update({
    where: { id: lessonA.id },
    data: {
      activityId: letterAActivity.id,
      quizId: letterAQuiz.id,
    },
  });

  // The dev story library is `stories.ts` + `seedStories()`; a second inline owner made `db:seed` non-idempotent (page id collision).

  const ChildProfileUpdate = await prisma.childProfile.update({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    data: { avatarCharacterId: characterLion.id },
  });
  await prisma.childCharacter.upsert({
    where: {
      childId_characterId: {
        childId: ChildProfileUpdate.id,
        characterId: characterLion.id,
      },
    },
    update: {},
    create: {
      childId: ChildProfileUpdate.id,
      characterId: characterLion.id,
    },
  });

  // Developer scaffolding for `GET /api/content/*`; upserted on stable ids so re-seeding changes no row count.

  // Local paths, not an unresolvable CDN: a broken media url is indistinguishable from a broken player, and a remote host
  // missing from `MEDIA_ASSET_HOSTS` makes `next/image` throw and takes down the whole home screen.
  const jungleMascot = await prisma.mediaAsset.upsert({
    where: { id: "00000000-0000-0000-0000-000000000401" },
    update: { url: "/dev/mascot-jungle-monkey.png" },
    create: {
      id: "00000000-0000-0000-0000-000000000401",
      url: "/dev/mascot-jungle-monkey.png",
      kind: "image",
    },
  });

  const letterAIntroAudioEn = await prisma.mediaAsset.upsert({
    where: { id: "00000000-0000-0000-0000-000000000405" },
    update: { url: "/dev/letter-a-intro.en.mp3" },
    create: {
      id: "00000000-0000-0000-0000-000000000405",
      url: "/dev/letter-a-intro.en.mp3",
      kind: "audio",
      language: "en",
    },
  });

  // A separate update because the `jungle` upsert above passes `update: {}`.
  await prisma.world.update({
    where: { id: jungle.id },
    data: { mascotAssetId: jungleMascot.id },
  });

  const dragTheAnimalHome = await prisma.activity.upsert({
    where: { id: "00000000-0000-0000-0000-000000000110" },
    update: { definition: asJson(validDragDrop) },
    create: {
      id: "00000000-0000-0000-0000-000000000110",
      type: "drag_drop",
      status: "published",
      schemaVersion: validDragDrop.schemaVersion,
      definition: asJson(validDragDrop),
    },
  });

  const letterASoundsQuiz = await prisma.quiz.upsert({
    where: { id: "00000000-0000-0000-0000-000000000210" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000210",
      title: "Letter A Sounds Quiz",
      status: "published",
    },
  });

  const quizQuestions = [
    {
      id: "00000000-0000-0000-0000-000000000211",
      format: "mcq",
      definition: validMcq,
    },
    {
      id: "00000000-0000-0000-0000-000000000212",
      format: "picture_select",
      definition: validPictureSelect,
    },
    {
      id: "00000000-0000-0000-0000-000000000213",
      format: "mcq",
      definition: validMcq,
    },
  ] as const;

  for (const [index, question] of quizQuestions.entries()) {
    await prisma.quizQuestion.upsert({
      where: { id: question.id },
      update: { definition: asJson(question.definition) },
      create: {
        id: question.id,
        quizId: letterASoundsQuiz.id,
        format: question.format,
        sortOrder: index + 1,
        schemaVersion: question.definition.schemaVersion,
        definition: asJson(question.definition),
      },
    });
  }

  const letterASounds = await prisma.lesson.upsert({
    where: {
      topicId_slug: { topicId: lettersTopic.id, slug: "letter-a-sounds" },
    },
    // Shares `letter:A` with the draft lesson on purpose: the report's dedupe stops a child who finished both being credited twice.
    update: {
      conceptsIntroduced: ["letter:A", "word:apple", "word:alligator"],
      explainer: explainerFor("letter-a-sounds"),
    },
    create: {
      slug: "letter-a-sounds",
      explainer: explainerFor("letter-a-sounds"),
      title: "The Letter A",
      sortOrder: 2,
      gradeLevels: ["CLASS_1"],
      status: "published",
      topicId: lettersTopic.id,
      worldId: jungle.id,
      activityId: dragTheAnimalHome.id,
      quizId: letterASoundsQuiz.id,
      conceptsIntroduced: ["letter:A", "word:apple", "word:alligator"],
    },
  });

  await prisma.lessonTranslation.upsert({
    where: {
      lessonId_language: { lessonId: letterASounds.id, language: "en" },
    },
    update: {
      title: "The Letter A",
      introAudioAssetId: letterAIntroAudioEn.id,
    },
    create: {
      lessonId: letterASounds.id,
      language: "en",
      title: "The Letter A",
      introScript: "Hello! Today we are going to learn the letter A.",
      introAudioAssetId: letterAIntroAudioEn.id,
    },
  });

  await prisma.lessonTranslation.upsert({
    where: {
      lessonId_language: { lessonId: letterASounds.id, language: "bn" },
    },
    update: { title: "অক্ষর A" },
    create: {
      lessonId: letterASounds.id,
      language: "bn",
      title: "অক্ষর A",
      introScript: "হ্যালো! আজ আমরা A বর্ণটি শিখব।",
      // No Bangla narration: exercises `assetFallbacks.introAudioUrl` (FR-I18N-01).
    },
  });

  const letterAPractice = await prisma.lesson.upsert({
    where: {
      topicId_slug: { topicId: lettersTopic.id, slug: "letter-a-practice" },
    },
    // Practice, not new ground: revisits `letter:A`, so an empty array is the honest value.
    update: {
      conceptsIntroduced: [],
      explainer: explainerFor("letter-a-practice"),
    },
    create: {
      slug: "letter-a-practice",
      explainer: explainerFor("letter-a-practice"),
      title: "Practise the Letter A",
      sortOrder: 3,
      gradeLevels: ["CLASS_1"],
      status: "published",
      topicId: lettersTopic.id,
      worldId: jungle.id,
      activityId: dragTheAnimalHome.id,
      conceptsIntroduced: [],
    },
  });

  await prisma.lessonTranslation.upsert({
    where: {
      lessonId_language: { lessonId: letterAPractice.id, language: "en" },
    },
    update: { title: "Practise the Letter A" },
    create: {
      lessonId: letterAPractice.id,
      language: "en",
      title: "Practise the Letter A",
      introScript: "Let's practise the letter A together!",
    },
  });

  // Awaiting human review; must never reach a child.
  await prisma.lesson.upsert({
    where: { topicId_slug: { topicId: lettersTopic.id, slug: "letter-c" } },
    update: { conceptsIntroduced: ["letter:C", "word:cat"] },
    create: {
      slug: "letter-c",
      title: "The Letter C",
      sortOrder: 5,
      gradeLevels: ["CLASS_1"],
      status: "in_review",
      topicId: lettersTopic.id,
      worldId: jungle.id,
      conceptsIntroduced: ["letter:C", "word:cat"],
    },
  });

  // Published with no explainer, as every lesson was before spec 44: its Explain step completes at once.
  await prisma.lesson.upsert({
    where: {
      topicId_slug: { topicId: lettersTopic.id, slug: "letter-z-advanced" },
    },
    update: { conceptsIntroduced: ["letter:Z", "word:zebra"] },
    create: {
      slug: "letter-z-advanced",
      title: "The Letter Z",
      sortOrder: 6,
      gradeLevels: ["CLASS_2"],
      status: "published",
      topicId: lettersTopic.id,
      worldId: jungle.id,
      conceptsIntroduced: ["letter:Z", "word:zebra"],
    },
  });

  // Last: the fixtures resolve their worlds by slug. Also runnable alone via `seed:stories`.
  await seedStories(prisma);

  // Last: resolves worlds and subjects by the slugs created above.
  await seedJourney(prisma);
}

async function main() {
  const reference = await seedReference();
  if (process.argv.includes("--reference-only")) {
    return;
  }
  await seedDevFixtures(reference);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

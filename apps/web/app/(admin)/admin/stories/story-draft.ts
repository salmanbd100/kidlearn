import type {
  AdminStory,
  GradeLevelValue,
  Locale,
  QuizQuestionDefinition,
} from "@kidlearn/types";

export type LocalizedDraft = Record<Locale, string>;

export type PageDraft = {
  /** React key: an unsaved page has no id yet, and an index would move the focus with a reorder. */
  key: string;
  /** Absent until the page has been saved once. */
  id?: string;
  text: LocalizedDraft;
  illustrationAssetId: string | null;
  illustrationUrl: string;
};

export type QuestionItem = {
  /** React key: a story's questions carry no ids. */
  key: string;
  definition: QuizQuestionDefinition;
};

export type StoryDraft = {
  slug: string;
  theme: string;
  gradeLevels: GradeLevelValue[];
  title: LocalizedDraft;
  moral: LocalizedDraft;
  coverAssetId: string | null;
  coverUrl: string;
  pages: PageDraft[];
  quiz: QuestionItem[];
};

let newQuestionCount = 0;

/** `key` names the question replaced; without one, or with one that has gone, the question joins at the end. */
export function withQuestion(
  quiz: readonly QuestionItem[],
  key: string | undefined,
  definition: QuizQuestionDefinition,
): QuestionItem[] {
  if (quiz.some((one) => one.key === key)) {
    return quiz.map((one) => (one.key === key ? { ...one, definition } : one));
  }
  newQuestionCount += 1;
  return [...quiz, { key: `new-${newQuestionCount}`, definition }];
}

let newPageCount = 0;

export function emptyPage(): PageDraft {
  newPageCount += 1;
  return {
    key: `new-${newPageCount}`,
    text: { en: "", bn: "" },
    illustrationAssetId: null,
    illustrationUrl: "",
  };
}

export function draftFrom(existing: AdminStory | undefined): StoryDraft {
  if (existing === undefined) {
    return {
      slug: "",
      theme: "",
      gradeLevels: [],
      title: { en: "", bn: "" },
      moral: { en: "", bn: "" },
      coverAssetId: null,
      coverUrl: "",
      pages: [emptyPage()],
      quiz: [],
    };
  }
  return {
    slug: existing.slug,
    theme: existing.theme,
    gradeLevels: existing.gradeLevels,
    title: existing.translations,
    moral: existing.moral,
    coverAssetId: existing.coverAssetId,
    coverUrl: existing.coverImageUrl ?? "",
    pages: existing.pages.map((page) => ({
      key: page.id,
      id: page.id,
      text: page.text,
      illustrationAssetId: page.illustrationAssetId,
      illustrationUrl: page.illustrationUrl ?? "",
    })),
    quiz: existing.quiz.map((definition, index) => ({
      key: `saved-${index}`,
      definition,
    })),
  };
}

export function movePage(
  pages: readonly PageDraft[],
  index: number,
  offset: -1 | 1,
): PageDraft[] {
  const page = pages[index];
  const neighbour = pages[index + offset];
  if (page === undefined || neighbour === undefined) return [...pages];
  return pages.map((one, position) => {
    if (position === index) return neighbour;
    return position === index + offset ? page : one;
  });
}

export function slugFrom(title: string): string {
  return title
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 64)
    .replace(/^-+|-+$/g, "");
}

/** What both the create and the edit body carry; the slug is sent on create only. */
export function storyBody(draft: StoryDraft) {
  return {
    theme: draft.theme,
    gradeLevels: draft.gradeLevels,
    title: draft.title,
    moral: draft.moral,
    coverAssetId: draft.coverAssetId,
    pages: draft.pages.map((page) => ({
      ...(page.id === undefined ? {} : { id: page.id }),
      illustrationAssetId: page.illustrationAssetId,
      text: page.text,
    })),
    quiz: draft.quiz.map(({ definition }) => definition),
  };
}

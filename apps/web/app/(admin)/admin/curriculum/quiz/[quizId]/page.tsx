import { QuizEditorScreen } from "./QuizEditorScreen";

export default async function AdminQuizPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const { quizId } = await params;

  return <QuizEditorScreen quizId={quizId} />;
}

import { NewActivityScreen } from "./NewActivityScreen";

export default async function NewActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ lessonId?: string | string[] }>;
}) {
  const { lessonId } = await searchParams;

  return (
    <NewActivityScreen
      lessonId={typeof lessonId === "string" ? lessonId : undefined}
    />
  );
}

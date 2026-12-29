import { StudentGuard } from "@/app/(student)/StudentGuard";
import { SubjectScreen } from "./SubjectScreen";

export default async function SubjectPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const { subjectId } = await params;

  return (
    <StudentGuard>
      <SubjectScreen subjectId={subjectId} />
    </StudentGuard>
  );
}

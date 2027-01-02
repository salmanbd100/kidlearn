import type { Metadata } from "next";
import { Suspense } from "react";
import { LessonPicker } from "@/features/site/home/LessonPicker";
import { loadOpenLessons } from "@/features/site/load-open-lessons";
import { requestLocale } from "@/shared/lib/request-locale";
import { HomeScreen } from "./HomeScreen";

export const metadata: Metadata = {
  title: "KidLearn — schoolbook lessons as short games, Class 1 to 5",
  description:
    "Short, playful lessons for primary-school children in Class 1 to 5, in Bangla and English. Try a lesson without signing in. No ads, no chat, nothing to buy.",
};

export default function HomePage() {
  return (
    <HomeScreen
      lessons={
        // The rest of the page does not wait for the API.
        <Suspense fallback={<div className="min-h-96" />}>
          <OpenLessons />
        </Suspense>
      }
    />
  );
}

async function OpenLessons() {
  return (
    <LessonPicker initial={await loadOpenLessons(await requestLocale())} />
  );
}

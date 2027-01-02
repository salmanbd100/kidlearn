import type { Metadata } from "next";
import { HomeScreen } from "./HomeScreen";

export const metadata: Metadata = {
  title: "KidLearn — schoolbook lessons as short games, Class 1 to 5",
  description:
    "Short, playful lessons for primary-school children in Class 1 to 5, in Bangla and English. Try a lesson without signing in. No ads, no chat, nothing to buy.",
};

export default function HomePage() {
  return <HomeScreen />;
}

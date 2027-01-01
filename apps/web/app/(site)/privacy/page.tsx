import type { Metadata } from "next";
import { PrivacyScreen } from "./PrivacyScreen";

export const metadata: Metadata = {
  title: "Privacy — KidLearn",
  description:
    "What KidLearn keeps about you and your child, who can see it, which services we use, and how to delete it.",
};

export default function PrivacyPage() {
  return <PrivacyScreen />;
}

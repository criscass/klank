import type { Metadata } from "next";
import { ComposerView } from "@/components/ComposerView";

export const metadata: Metadata = {
  title: "New phrase",
};

export default function AddPhrasePage() {
  return <ComposerView />;
}

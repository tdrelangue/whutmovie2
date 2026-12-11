import { notFound } from "next/navigation";
import { YouTubeLab } from "./youtube-lab";

// Phase 0 test bench for the hidden game: development only, never served
// by the deployed site.
export const metadata = {
  title: "Lab",
  robots: { index: false, follow: false },
};

export default function QpubLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <YouTubeLab />;
}

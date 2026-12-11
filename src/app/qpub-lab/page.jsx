import { YouTubeLab } from "./youtube-lab";

// Phase 0 test bench for the hidden game: not linked anywhere, not indexed.
export const metadata = {
  title: "Lab",
  robots: { index: false, follow: false },
};

export default function QpubLabPage() {
  return <YouTubeLab />;
}

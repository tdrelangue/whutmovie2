import QpubApp from "@/qpub/App";
import { qpubFontClasses } from "@/qpub/fonts";

// Hidden page: Question pour une Boisson. Not linked from the site menus,
// not indexed. Reached through the homepage easter egg (or the URL).
export const metadata = {
  title: "Question pour une Boisson",
  robots: { index: false, follow: false },
};

export default function PostCreditsPage() {
  return <QpubApp fontClasses={qpubFontClasses} />;
}

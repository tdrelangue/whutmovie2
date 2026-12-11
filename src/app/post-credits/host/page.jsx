import PresenterApp from "@/qpub/presenter/PresenterApp";
import { qpubFontClasses } from "@/qpub/fonts";

// Presenter's phone for Question pour une Boisson, reached through the
// presenter QR code shown by the game. Not indexed.
export const metadata = {
  title: "Question pour une Boisson · Présentateur",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06060D",
};

export default function PostCreditsHostPage() {
  return (
    <div className={qpubFontClasses}>
      <PresenterApp />
    </div>
  );
}

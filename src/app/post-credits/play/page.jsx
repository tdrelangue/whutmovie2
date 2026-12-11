import PhoneApp from "@/qpub/phone/PhoneApp";
import { qpubFontClasses } from "@/qpub/fonts";

// Player phones for Question pour une Boisson, reached through the QR code
// shown by the game. Not indexed.
export const metadata = {
  title: "Question pour une Boisson",
  robots: { index: false, follow: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06060D",
};

export default function PostCreditsPlayPage() {
  return (
    <div className={qpubFontClasses}>
      <PhoneApp />
    </div>
  );
}

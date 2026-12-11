import { Bangers, Barlow_Condensed, Oswald } from "next/font/google";

// The game's own type: self-hosted by Next, exposed as CSS variables that
// styles/global.css reads (--font-d / --font-h / --font-b).
const bangers = Bangers({ weight: "400", subsets: ["latin"], variable: "--qpub-font-bangers", display: "swap" });
const oswald = Oswald({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--qpub-font-oswald", display: "swap" });
const barlow = Barlow_Condensed({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--qpub-font-barlow",
  display: "swap",
});

export const qpubFontClasses = `${bangers.variable} ${oswald.variable} ${barlow.variable}`;

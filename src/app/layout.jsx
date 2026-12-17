import "./globals.css";
import SiteHeader from "@/components/site-header";
import { AccountProvider } from "@/components/account/account-provider";

export const metadata = {
  title: "WhutMovie - Curated Film Recommendations",
  description: "Discover top-rated films and honorable mentions curated with care. Dark, minimal, and accessible movie recommendations.",
  creator: "Orig",
  verification: {
    google: "gm4FVRwBDl-tNVun0D1digU6fT-2pcCp02MiGnLxETI",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to the content</a>
        <AccountProvider>
          <div className="min-h-screen flex flex-col">
            <SiteHeader />
            <main id="main" tabIndex={-1} className="flex-1 outline-none mx-auto w-full max-w-6xl px-4 py-8">
              {children}
            </main>
            <footer className="border-t border-border py-6 mt-auto">
              <div className="mx-auto max-w-6xl px-4 text-center text-sm text-muted-foreground space-y-1">
                <p>&copy; {new Date().getFullYear()} WhutMovie. All rights reserved.</p>
                <p className="text-xs">
                  Built by{" "}
                  <a
                    href="https://orig-audit.netlify.app"
                    className="underline hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm transition-colors"
                  >
                    Orig
                  </a>
                </p>
              </div>
            </footer>
          </div>
        </AccountProvider>
      </body>
    </html>
  );
}

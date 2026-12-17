import type { AppProps } from "next/app";
import Head from "next/head";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { useEffect } from "react";
import { AuthProvider } from "@/context/userContext";
import { LiveBusProvider } from "@/context/LiveBusContext";
import { MapProvider } from "@/context/MapContext";
import { UIProvider } from "@/context/UIContext";
import { LanguageModal } from "@/components/app/LanguageModal";
import "@/styles/globals.css";

const text = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-text", display: "swap" });
const display = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-display-face", display: "swap" });

interface TranslateElement {
  new (options: { pageLanguage: string; includedLanguages?: string; autoDisplay?: boolean }, elementId: string): unknown;
}

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: { translate?: { TranslateElement?: TranslateElement } };
  }
}

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js").catch(() => undefined);
    }
  }, []);

  // Google Translate powers the language switcher; its own toolbar stays hidden.
  useEffect(() => {
    if (document.getElementById("google-translate-script")) return;
    window.googleTranslateElementInit = () => {
      const Translate = window.google?.translate?.TranslateElement;
      if (Translate) new Translate({ pageLanguage: "en", includedLanguages: "en,hi,bn,pa,ta,te,gu,ml,kn,mr,or", autoDisplay: false }, "google_translate_element");
    };
    const script = document.createElement("script");
    script.id = "google-translate-script";
    script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    script.async = true;
    document.body.appendChild(script);
  }, []);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#2553e8" />
        <link rel="icon" type="image/svg+xml" href="/logo.svg" />
      </Head>
      {/* The theme reads these on :root, so the font variables must live there too. */}
      <style jsx global>{`
        :root {
          --font-text: ${text.style.fontFamily};
          --font-display-face: ${display.style.fontFamily};
        }
      `}</style>
      <div className="h-full font-sans">
        <UIProvider>
          <AuthProvider>
            <LiveBusProvider>
              <MapProvider>
                <Component {...pageProps} />
                <LanguageModal />
              </MapProvider>
            </LiveBusProvider>
          </AuthProvider>
        </UIProvider>
        <div id="google_translate_element" className="hidden" />
      </div>
    </>
  );
}

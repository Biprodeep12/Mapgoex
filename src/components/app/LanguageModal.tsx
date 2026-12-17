import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useUI } from "@/context/UIContext";
import { Modal } from "@/components/ui/Modal";

const LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "or", name: "Odia", native: "ଓଡ଼ିଆ" },
];

/** Page translation runs on the Google Translate widget loaded in _app. */
export function LanguageModal() {
  const { languageOpen, setLanguageOpen, toast } = useUI();
  const [current, setCurrent] = useState("en");

  useEffect(() => {
    if (languageOpen) setCurrent(localStorage.getItem("lang") || "en");
  }, [languageOpen]);

  if (!languageOpen) return null;

  const change = (code: string) => {
    localStorage.setItem("lang", code);
    if (code === "en") {
      // Going back to English means dropping the widget's cookie and reloading.
      document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${location.hostname}`;
      window.location.reload();
      return;
    }
    const select = document.querySelector<HTMLSelectElement>(".goog-te-combo");
    if (!select) {
      toast("Translation is still loading. Try again in a few seconds.", "error");
      return;
    }
    select.value = code;
    select.dispatchEvent(new Event("change"));
    setCurrent(code);
    setLanguageOpen(false);
  };

  return (
    <Modal title="Language" onClose={() => setLanguageOpen(false)} size="sm">
      <ul className="p-2 notranslate" translate="no">
        {LANGUAGES.map((lang) => (
          <li key={lang.code}>
            <button onClick={() => change(lang.code)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-ink-50">
              <span className="flex-1">
                <span className="block text-sm font-medium text-ink-900">{lang.native}</span>
                {lang.native !== lang.name && <span className="block text-xs text-ink-500">{lang.name}</span>}
              </span>
              {current === lang.code && <Check className="h-4.5 w-4.5 text-ink-900" />}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

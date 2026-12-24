import { useEffect, useState, type ReactNode } from "react";
import { useStrings } from "../i18n";

/** A button that copies something, and says so. */
export default function Copy({ text, className, children }: { text: () => string; className: string; children: ReactNode }) {
  const t = useStrings();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);
  return (
    <button type="button" className={className} aria-live="polite" onClick={() => void navigator.clipboard?.writeText(text()).then(() => setCopied(true))}>
      {copied ? t.copied : children}
    </button>
  );
}

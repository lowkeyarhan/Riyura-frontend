import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import ErrorScreen from "@riyura/ui-web/ErrorScreen";

export const metadata: Metadata = {
  title: "Access restricted | Riyura",
};

export default function AccessRestrictedPage() {
  return (
    <ErrorScreen
      hero={
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10">
          <ShieldAlert className="h-8 w-8 text-amber-500" strokeWidth={1.5} />
        </div>
      }
      title="Developer tools detected"
      description="Riyura has restricted this page because browser developer tools were detected while the application was open. Close Developer Tools before returning to Riyura."
      actions={
        // eslint-disable-next-line @next/next/no-html-link-for-pages -- hard reload restarts the guard
        <a
          href="/"
          className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-white/90 active:scale-95"
          style={{ fontFamily: "Montserrat, sans-serif" }}
        >
          Return to Riyura
        </a>
      }
    />
  );
}

import { AppShell } from "@/components/app-shell";
import { PageFooter, PageHeader } from "@/components/page-chrome";
import { LangProvider } from "@/lib/i18n";

export default function Home() {
  return (
    <LangProvider>
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-5 sm:py-10">
        <PageHeader />
        <AppShell />
        <PageFooter />
      </main>
    </LangProvider>
  );
}

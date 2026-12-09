import { SiteHeader } from "@/components/landing/site-header";
import WatchesPage from "../../(app)/watches/page";

export default function LocalizedWatchPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 md:px-8">
        <WatchesPage />
      </main>
    </>
  );
}

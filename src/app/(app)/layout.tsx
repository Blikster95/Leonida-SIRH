import { Logo } from "@/components/Logo";
import { Navigation } from "@/components/Navigation";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:pl-72">
      <aside className="border-b border-bord bg-surface px-4 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:w-72 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-6">
        <div className="mb-4 px-3 lg:mb-10">
          <Logo />
        </div>
        <Navigation />
      </aside>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

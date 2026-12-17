import { SearchNormal1, Notification } from "iconsax-reactjs";
import { BookingNotifications } from "@/components/dashboard/booking-notifications";
import { getAppDict } from "@/lib/i18n/server";

export async function Topbar() {
  const s = (await getAppDict()).shell;
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-[var(--shell-line)] bg-white px-4 md:px-6">
      <div className="relative flex-1 max-w-2xl">
        <SearchNormal1
          size={18}
          color="#94a3b8"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
        />
        <input
          type="search"
          placeholder={s.search}
          className="h-10 w-full rounded-lg border-2 border-[var(--shell-line)] bg-white pl-11 pr-4 text-sm text-slate-700 placeholder:text-[var(--shell-muted)] transition-colors focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <div className="ml-auto flex items-center gap-3">
        <button
          aria-label={s.notifications}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-[var(--shell-bg)]"
        >
          <Notification size={20} variant="Bulk" color="#475569" />
          <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
        </button>
        <BookingNotifications />
      </div>
    </header>
  );
}

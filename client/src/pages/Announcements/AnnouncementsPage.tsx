import { Megaphone } from "lucide-react";
import AnnouncementBoard from "./AnnouncementBoard";

const AnnouncementsPage = () => {
  return (
    <div className="space-y-5">
      <header
        className="relative overflow-hidden rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full bg-[#FFB800]/15 blur-2xl"
        />
        <div className="relative flex items-center gap-4">
          <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20 sm:flex">
            <Megaphone className="h-7 w-7 text-[#FFB800]" />
          </span>
          <div>
            <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
              FilSched
            </p>
            <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">Announcements</h1>
            <p className="mt-1 max-w-2xl text-base leading-snug text-white/90">
              Notices posted by the Super Admin, Event Admin, and Vehicle Admin appear here and on every dashboard.
            </p>
          </div>
        </div>
      </header>
      <AnnouncementBoard showComposer />
    </div>
  );
};

export default AnnouncementsPage;
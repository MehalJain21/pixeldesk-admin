"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import PixelButton from "@/components/ui/PixelButton";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "🏠", ready: true },
  { label: "Clients", href: "/clients", icon: "👥", ready: false },
  { label: "Invoices", href: "/invoices", icon: "🧾", ready: false },
  { label: "Email Logs", href: "/email-logs", icon: "✉️", ready: false },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const xp = user?.xp?.xp ?? 0;
  const level = user?.xp?.level ?? 1;
  const xpInLevel = xp % 100;

  return (
    <aside className="flex shrink-0 flex-col gap-8 border-b-4 border-line bg-panel p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r-4">
      <h1 className="font-pixel text-sm leading-relaxed text-neon">
        PIXEL
        <br />
        DESK
      </h1>

      <nav>
        <ul className="flex flex-col gap-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;

            if (!item.ready) {
              return (
                <li
                  key={item.href}
                  className="flex items-center justify-between border-l-4 border-transparent px-3 py-2 text-muted opacity-60"
                >
                  <span>
                    {item.icon} {item.label}
                  </span>
                  <span className="font-pixel text-[8px] text-sun">SOON</span>
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center px-3 py-2 border-l-4 ${
                    active
                      ? "border-neon bg-panel-2 text-neon"
                      : "border-transparent text-ink hover:bg-panel-2"
                  }`}
                >
                  {item.icon} {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <div className="border-4 border-line bg-night p-3">
          <p className="truncate text-ink">{user?.name}</p>
          <p className="font-pixel text-[8px] uppercase text-sky">
            {user?.role}
          </p>

          <p className="mt-3 font-pixel text-[8px] text-sun">
            LVL {level} · {xp} XP
          </p>
          <div className="mt-2 h-3 border-2 border-black bg-panel">
            <div className="h-full bg-sun" style={{ width: `${xpInLevel}%` }} />
          </div>
        </div>

        <PixelButton variant="ghost" onClick={logout}>
          Logout
        </PixelButton>
      </div>
    </aside>
  );
}
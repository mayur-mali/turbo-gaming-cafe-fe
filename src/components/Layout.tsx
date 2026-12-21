import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Store,
  BarChart3,
  Award,
  MonitorSmartphone,
  CalendarClock,
  Trophy,
  ChevronDown,
  ChevronRight,
  Menu,
  Sun,
  Moon,
  Gamepad2,
  LogOut,
  Database,
  KeyRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ChangePasswordModal from "./ChangePasswordModal";

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="hidden md:flex h-9 px-2.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 items-center text-right shadow-sm">
      <span className="text-[12px] font-semibold tabular-nums whitespace-nowrap text-gray-800 dark:text-gray-100">
        {now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })}
      </span>
    </div>
  );
}

interface NavItem {
  label: string;
  to: string;
  permission?: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  items?: NavItem[];
  to?: string;
  permission?: string;
  ownerOnly?: boolean;
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
    to: "/",
  },
  {
    id: "shop-setup",
    label: "Shop Setup",
    icon: <Store className="w-[18px] h-[18px]" />,
    items: [
      {
        label: "Rate Card",
        to: "/shop-setup/rate-card",
        permission: "Manage Rate Card",
      },
      {
        label: "Manage Resources",
        to: "/shop-setup/resources",
        permission: "Manage Resources",
      },
      {
        label: "Manage Staff",
        to: "/shop-setup/staff",
        permission: "Manage Staff",
      },
      {
        label: "Manage Snacks",
        to: "/shop-setup/snacks",
        permission: "Manage Snacks",
      },
      {
        label: "Live Session View",
        to: "/shop-setup/live-session",
        permission: "Customer Live View",
      },
      { label: "Tax Config", to: "/shop-setup/tax", permission: "Tax & GST" },
      {
        label: "Shop Details",
        to: "/shop-setup/details",
        permission: "Shop Details",
      },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    icon: <BarChart3 className="w-[18px] h-[18px]" />,
    items: [
      {
        label: "System Usage",
        to: "/reports/usage",
        permission: "System Usage",
      },
      {
        label: "Daily Revenue",
        to: "/reports/daily-revenue",
        permission: "Daily Revenue",
      },
      {
        label: "Monthly Revenue",
        to: "/reports/monthly-revenue",
        permission: "Monthly Revenue",
      },
      {
        label: "Snacks Report",
        to: "/reports/snacks",
        permission: "Snacks Sales",
      },
      {
        label: "Activity Timeline",
        to: "/reports/timeline",
        permission: "Activity Timeline",
      },
      {
        label: "Expenses",
        to: "/reports/expenses",
        permission: "Expense Tracker",
      },
    ],
  },
  {
    id: "rewards",
    label: "Rewards Setup",
    icon: <Award className="w-[18px] h-[18px]" />,
    items: [
      { label: "Membership Plans", to: "/rewards/memberships" },
      { label: "Membership Report", to: "/rewards/report" },
      { label: "Loyalty Program", to: "/rewards/loyalty" },
      { label: "Customer Details", to: "/rewards/customers" },
    ],
  },
  {
    id: "devices",
    label: "Device Control",
    icon: <MonitorSmartphone className="w-[18px] h-[18px]" />,
    items: [
      { label: "PC Lock", to: "/devices/pc-lock" },
      { label: "TV Lock", to: "/devices/tv-lock" },
      { label: "Smart Plug", to: "/devices/smart-plug" },
    ],
  },
  {
    id: "bookings",
    label: "Advanced Bookings",
    icon: <CalendarClock className="w-[18px] h-[18px]" />,
    to: "/bookings",
  },
  {
    id: "tournaments",
    label: "Tournaments",
    icon: <Trophy className="w-[18px] h-[18px]" />,
    to: "/tournaments",
  },
  {
    id: "neon-usage",
    label: "Neon DB Usage",
    icon: <Database className="w-[18px] h-[18px]" />,
    to: "/admin/neon-usage",
    ownerOnly: true,
  },
];

export default function Layout() {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved ? saved === "dark" : true;
  });
  const [openGroup, setOpenGroup] = useState<string>("shop-setup");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const matched = NAV_GROUPS.find((g) =>
      g.items?.some((item) => location.pathname.startsWith(item.to)),
    );
    if (matched) setOpenGroup(matched.id);
  }, [location.pathname]);

  const visibleGroups = NAV_GROUPS.map((g) => {
    if (g.ownerOnly && !user?.isOwner) return null;
    if (g.items) {
      const filtered = g.items.filter((item) => hasPermission(item.permission));
      return filtered.length > 0 ? { ...g, items: filtered } : null;
    }
    return hasPermission(g.permission) ? g : null;
  }).filter((g): g is NavGroup => g !== null);

  const initials = (user?.name || "SO")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex w-full bg-slate-50 dark:bg-gray-900 text-gray-900 dark:text-gray-50">
      {/* Fixed 236px Deep Navy Sidebar */}
      <aside
        className={`${
          collapsed ? "w-16" : "w-[236px]"
        } shrink-0 sticky top-0 h-screen overflow-y-auto bg-[#0b1020] text-slate-200 border-r border-white/[0.06] flex flex-col justify-between select-none transition-all duration-200`}
      >
        <div className="p-3 flex flex-col gap-2">
          {/* Brand Mark */}
          <div className="h-12 px-2 flex items-center gap-2.5 border-b border-white/[0.06] mb-1">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
              <Gamepad2 className="w-[18px] h-[18px]" />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-bold text-white truncate">
                  Turbo Gaming
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  Zone POS
                </span>
              </div>
            )}
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {visibleGroups.map((group) => {
              if (group.to) {
                return (
                  <NavLink
                    key={group.id}
                    to={group.to}
                    end={group.to === "/"}
                    className={({ isActive }) =>
                      `h-9 px-3 rounded-lg flex items-center justify-between text-[13px] font-medium transition-colors ${
                        isActive
                          ? "bg-white/[0.06] text-white"
                          : "text-slate-200 hover:bg-white/[0.06]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={
                              isActive ? "text-[#818cf8]" : "text-slate-400"
                            }
                          >
                            {group.icon}
                          </span>
                          {!collapsed && (
                            <span className="truncate">{group.label}</span>
                          )}
                        </span>
                        {!collapsed && isActive && (
                          <span className="w-2 h-2 rounded-full bg-[#818cf8] shadow-[0_0_8px_#818cf8]" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              }

              const isOpen = openGroup === group.id;
              return (
                <div key={group.id} className="flex flex-col gap-1 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (collapsed) setCollapsed(false);
                      setOpenGroup(isOpen ? "" : group.id);
                    }}
                    className="h-9 px-3 rounded-lg flex items-center justify-between text-slate-200 hover:bg-white/[0.06] text-[13px] font-medium w-full text-left"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="text-slate-400">{group.icon}</span>
                      {!collapsed && (
                        <span className="truncate">{group.label}</span>
                      )}
                    </span>
                    {!collapsed &&
                      (isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      ))}
                  </button>
                  {!collapsed && isOpen && group.items && (
                    <div className="pl-4 flex flex-col gap-1">
                      {group.items.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          className={({ isActive }) =>
                            `h-8 pl-3 pr-2 rounded-md flex items-center gap-2 text-[12.5px] font-medium transition-colors ${
                              isActive
                                ? "text-white bg-white/[0.06]"
                                : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <span
                                  className="w-[7px] h-[7px] rounded-full bg-[#818cf8] shrink-0"
                                  style={{
                                    boxShadow:
                                      "0 0 0 3px #0b1020, 0 0 10px #818cf8cc",
                                  }}
                                />
                              )}
                              <span className="truncate">{item.label}</span>
                            </>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-indigo-600/80 flex items-center justify-center text-[12px] font-semibold text-white shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-medium text-white truncate">
                  {user?.name || "Shop Owner"}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 truncate">
                  {user?.role || "Owner"}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!collapsed && (
              <button
                type="button"
                onClick={() => setPwModalOpen(true)}
                title="Change password"
                aria-label="Change password"
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              title="Logout"
              aria-label="Logout"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
      <ChangePasswordModal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
      />

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col canvas-grid-light">
        {/* Sticky 65px Top Header */}
        <header className="h-[65px] sticky top-0 z-30 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="w-9 h-9 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 flex items-center justify-center text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
            <h1 className="text-base sm:text-2xl font-extrabold italic leading-none tracking-tight text-indigo-700 dark:text-indigo-400 truncate">
              Welcome to Turbo Gaming Zone
            </h1>
          </div>

          {/* Right 36px (h-9) Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 flex items-center justify-center text-gray-600 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-gray-600"
            >
              {dark ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
            <LiveClock />
          </div>
        </header>

        <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

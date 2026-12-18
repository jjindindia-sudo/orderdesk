import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, ShoppingCart, Users, FileBarChart, Boxes, Settings, History, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/orders", label: "Sales Orders", icon: ShoppingCart, testid: "nav-orders" },
  { to: "/clients", label: "Clients", icon: Users, testid: "nav-clients" },
  { to: "/reports", label: "Reports", icon: FileBarChart, testid: "nav-reports" },
  { to: "/activity", label: "Activity", icon: History, testid: "nav-activity" },
  { to: "/settings", label: "Settings", icon: Settings, testid: "nav-settings" },
];

const pageTitle = (path) => {
  if (path.startsWith("/orders")) return "Sales Orders";
  if (path.startsWith("/clients")) return "Clients";
  if (path.startsWith("/reports")) return "Reports";
  if (path.startsWith("/activity")) return "Activity";
  if (path.startsWith("/settings")) return "Settings";
  return "Dashboard";
};

const UserBadge = () => {
  const { user, logout } = useAuth();
  return (
    <>
      <span className="text-xs text-slate-500 hidden sm:block" data-testid="logged-in-user">
        {user?.email}
      </span>
      <button
        onClick={logout}
        data-testid="logout-btn"
        className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 rounded-lg px-3 py-1.5 transition-colors"
      >
        <LogOut className="w-3.5 h-3.5" /> Logout
      </button>
    </>
  );
};

export default function Layout() {
  const location = useLocation();
  const title = pageTitle(location.pathname);
  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-slate-900 flex items-center justify-center">
              <Boxes className="w-5 h-5 text-white" strokeWidth={2} />
            </div>
            <div>
              <div className="font-heading font-bold text-slate-900 text-base leading-tight">
                OrderDesk
              </div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-slate-500">
                Sales OS
              </div>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                data-testid={item.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <div className="text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Tip</div>
            Use the Dispatch action on an order to fulfil quantity in parts.
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-slate-200 flex items-center px-6">
          <h1
            data-testid="page-title"
            className="font-heading text-xl font-semibold text-slate-900"
          >
            {title}
          </h1>
          <div className="ml-auto flex items-center gap-3">
            <UserBadge />
          </div>
        </header>

        {/* Mobile nav */}
        <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex gap-2 overflow-x-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              data-testid={`m-${item.testid}`}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  isActive ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { Outlet, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  Home,
  MessageSquare,
  Calendar,
  FolderOpen,
  Target,
  User,
  LogOut,
  Pin,
} from "lucide-react";

const Layout = ({ onLogout }) => {
  const navItems = [
    { path: "/", icon: Home, label: "Dashboard" },
    { path: "/edith", icon: MessageSquare, label: "E.D.I.T.H." },
    { path: "/planner", icon: Calendar, label: "Planner" },
    { path: "/documents", icon: FolderOpen, label: "Document Library" },
    { path: "/productivity", icon: Target, label: "Productivity Zone" },
  ];

  const location = useLocation();
  const [isPinned, setIsPinned] = useState(() => {
    try {
      return localStorage.getItem("sidebarPinned") === "true";
    } catch {
      return false;
    }
  });
  const [isHovered, setIsHovered] = useState(false);
  const isExpanded = isPinned || isHovered;

  useEffect(() => {
    if (!isPinned) setIsHovered(false);
  }, [location.pathname, isPinned]);

  const togglePin = () => {
    setIsPinned((p) => {
      const next = !p;
      try {
        localStorage.setItem("sidebarPinned", next ? "true" : "false");
      } catch {}
      return next;
    });
  };

  return (
    <div className="flex h-screen bg-[#0A0A0B] text-white">
      {/* Sidebar */}
      <aside
  onMouseEnter={() => setIsHovered(true)}
  onMouseLeave={() => setIsHovered(false)}
  className={`${
    isExpanded ? "max-w-[270px]" : "max-w-[60px]"
  } bg-[#111113] backdrop-blur-xl border-r border-white/5 flex flex-col justify-between transition-[max-width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] overflow-hidden`}
>
  {/* Top Section (logo + pin) */}
  <div className="p-4 border-b border-white/5">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3 overflow-hidden">
        <div className="w-8 h-8 rounded bg-white/5 flex items-center justify-center flex-shrink-0">
          ED
        </div>

        <div
          className={`transition-opacity duration-200 delay-150 ${
            isExpanded ? "opacity-100" : "opacity-0"
          }`}
        >
          <h1 className="text-xl font-bold tracking-tight whitespace-nowrap">
            E.D.I.T.H.
          </h1>
        </div>
      </div>

      {isExpanded && (
        <button
          onClick={togglePin}
          title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
          className="p-2 rounded hover:bg-white/5 flex-shrink-0"
        >
          <Pin size={16} className={isPinned ? "text-cyan-400" : ""} />
        </button>
      )}
    </div>

    <div
      className={`mt-2 transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] overflow-hidden ${
        isExpanded ? "max-w-[280px] opacity-100" : "max-w-0 opacity-0"
      }`}
    >
      <p className="text-xs text-white/40 whitespace-nowrap">
        Education Dynamic Intelligent Task Handler
      </p>
    </div>
  </div>

  {/* Middle Section (nav icons) */}
  <div className="flex-1 flex flex-col justify-center">
    <nav className="p-2 space-y-3.5">
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === "/"}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-150 ${
              isActive
                ? "bg-white/10 text-white shadow-lg shadow-white/5"
                : "text-white/60 hover:bg-white/5 hover:text-white"
            }`
          }
        >
          <item.icon
            size={18}
            className={`${
              location.pathname === item.path ? "text-cyan-400" : ""
            } flex-shrink-0`}
          />
          <span
            className={`transition-opacity duration-200 delay-150 ${
              isExpanded ? "opacity-100" : "opacity-0"
            } whitespace-nowrap`}
          >
            {item.label}
          </span>
        </NavLink>
      ))}
    </nav>
  </div>

  {/* Bottom Section (account + logout) */}
  <div className="p-2 border-t border-white/5 space-y-3.5">
    <NavLink
      to="/profile"
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-150 ${
          isActive
            ? "bg-white/10 text-white shadow-lg shadow-white/5"
            : "text-white/60 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <User size={18} className={`${
        location.pathname === '/profile' ? "text-cyan-400" : ""
      } flex-shrink-0`} />
      <span
        className={`transition-opacity duration-200 delay-150 ${
          isExpanded ? "opacity-100" : "opacity-0"
        } whitespace-nowrap`}
      >
        Account
      </span>
    </NavLink>

    <button
      onClick={onLogout}
      className="flex items-center gap-3 px-3 py-3 w-full rounded-lg text-white/60 hover:bg-white/5 hover:text-white transition-all duration-150"
    >
      <LogOut size={18} className="flex-shrink-0" />
      <span
        className={`transition-opacity duration-200 delay-150 ${
          isExpanded ? "opacity-100" : "opacity-0"
        } whitespace-nowrap`}
      >
        Logout
      </span>
    </button>
  </div>
      </aside>



      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;

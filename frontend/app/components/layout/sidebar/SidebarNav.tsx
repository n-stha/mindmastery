import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { appRoutes } from "~/routes";

const SidebarNav = ({ children }: { children?: ReactNode }) => (
  <nav aria-label="Main navigation">
    <ul className="menu w-full px-2 pb-2 pt-0">
      {children}
      {appRoutes.map(({ path, label, icon: Icon }) => (
        <li key={path}>
          <NavLink
            to={`/${path}`}
            className={({ isActive }) =>
              `flex h-10 items-center gap-2 ${isActive ? "active" : ""}`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

export default SidebarNav;

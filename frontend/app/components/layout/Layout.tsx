import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { TopicsProvider } from "~/routes/topics/context/TopicsProvider";
import Sidebar from "./sidebar/Sidebar";
import SidebarController from "./sidebar/SidebarController";
import { useCompactLayout } from "./useCompactLayout";

const Layout = () => {
  const [isOpen, setIsOpen] = useState(false);
  const isCompact = useCompactLayout();
  const { pathname } = useLocation();

  useEffect(() => {
    setIsOpen(false);
  }, [isCompact]);

  useEffect(() => {
    if (isCompact) setIsOpen(false);
  }, [pathname, isCompact]);

  const toggleSidebar = () => setIsOpen((previous) => !previous);

  const sidebarPushesContent = isOpen && !isCompact;

  return (
    <TopicsProvider>
      <div className="min-h-screen overflow-x-hidden bg-base-100 text-base-content">
        {isOpen && isCompact && (
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={toggleSidebar}
            className="fixed inset-0 z-30 cursor-default bg-black/40"
          />
        )}

        {isOpen ? (
          <Sidebar onToggle={toggleSidebar} />
        ) : (
          <div className="fixed left-0 top-0 z-50 flex size-12 items-center justify-center">
            <SidebarController isOpen={false} onToggle={toggleSidebar} />
          </div>
        )}

        <main
          className={`
            min-h-screen min-w-0
            px-4 py-4 sm:px-8 lg:px-24
            transition-[margin] duration-300 ease-in-out
            ${sidebarPushesContent ? "ml-64" : "ml-0"}
          `}
        >
          <Outlet />
        </main>
      </div>
    </TopicsProvider>
  );
};

export default Layout;

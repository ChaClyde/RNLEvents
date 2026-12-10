import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader";
import AppSidebar from "./AppSidebar";
import MessengerDock from "./MessengerDock";
import Spinner from "../components/Spinner/Spinner";
import { SidebarProvider, useSidebar } from "../contexts/SidebarContext";
import { HeaderProvider } from "../contexts/HeaderContext";
import { ToastProvider } from "../contexts/ToastContext";
import {
  isPageFetching,
  subscribePageFetch,
} from "../services/fetchActivity";

const LayoutContent = () => {
  const { isOpen } = useSidebar();
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let settled = false;
    setVisible(true);

    const hide = () => {
      if (settled || isPageFetching()) return;
      settled = true;
      setVisible(false);
    };

    const stop = subscribePageFetch(hide);
    const giveUp = window.setTimeout(hide, 400);

    return () => {
      stop();
      window.clearTimeout(giveUp);
    };
  }, [pathname]);

  return (
    <>
      <AppSidebar />
      <AppHeader />

      {/*
        pt-26 = 104px: the 80px header + a 24px gap.
        The left margin follows the sidebar: w-64 (256px) when open,
        w-17 (68px icon rail) when collapsed. On phones the sidebar
        overlays the page, so there is no margin.
      */}
      <main
        className={`relative min-h-screen overflow-x-clip bg-transparent px-3 pb-8 pt-20 transition-[margin] duration-300 sm:px-6 sm:pt-26 ${
          isOpen ? "sm:ml-64" : "sm:ml-17"
        }`}
      >
        <div className="mx-auto w-full max-w-[1600px]">
          <Outlet />
        </div>
        {visible ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#eef6fd]/85 dark:bg-[#050d28]/85">
            <Spinner size="lg" />
          </div>
        ) : null}
        <MessengerDock />
      </main>
    </>
  );
};

const AppLayout = () => {
  return (
    <ToastProvider>
      <HeaderProvider>
        <SidebarProvider>
          <LayoutContent />
        </SidebarProvider>
      </HeaderProvider>
    </ToastProvider>
  );
};

export default AppLayout;

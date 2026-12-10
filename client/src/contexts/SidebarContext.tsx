import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { readSidebarOpen, SIDEBAR_KEY } from "../pages/Settings/preferences";

const MOBILE_QUERY = "(max-width: 639px)";

type SidebarContextType = {
  isOpen: boolean;
  isDesktopOpen: boolean;
  isMobile: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  closeMobileSidebar: () => void;
};

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);

  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }

  return context;
};

export const SidebarProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [isDesktopOpen, setIsDesktopOpen] = useState(readSidebarOpen);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const sync = () => {
      const mobile = media.matches;
      setIsMobile(mobile);
      if (mobile) setMobileOpen(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      localStorage.setItem(SIDEBAR_KEY, isDesktopOpen ? "expanded" : "collapsed");
    }
  }, [isDesktopOpen, isMobile]);

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((open) => !open);
      return;
    }
    setIsDesktopOpen((open) => !open);
  }, [isMobile]);

  const closeMobileSidebar = useCallback(() => setMobileOpen(false), []);

  return (
    <SidebarContext.Provider
      value={{
        isOpen: isMobile ? mobileOpen : isDesktopOpen,
        isDesktopOpen,
        isMobile,
        toggleSidebar,
        setSidebarOpen: setIsDesktopOpen,
        closeMobileSidebar,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
};

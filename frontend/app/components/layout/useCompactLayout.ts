import { useEffect, useState } from "react";

export const COMPACT_BREAKPOINT = "(max-width: 738px)";

export const useCompactLayout = () => {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(COMPACT_BREAKPOINT);
    const handleChange = (event: MediaQueryListEvent | MediaQueryList) =>
      setIsCompact(event.matches);

    handleChange(mediaQuery);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return isCompact;
};

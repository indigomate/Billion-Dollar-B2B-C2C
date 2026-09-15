import { useEffect, useState } from "react";
import { DESKTOP_NAV_MQ } from "../../../lib/dashboard-layout";

export function useDesktopLayout(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(DESKTOP_NAV_MQ).matches : false
  );

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_NAV_MQ);
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

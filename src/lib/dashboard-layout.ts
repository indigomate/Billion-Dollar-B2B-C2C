export const DESKTOP_NAV_MIN_PX = 1024;
export const DESKTOP_NAV_MQ = `(min-width: ${DESKTOP_NAV_MIN_PX}px)`;

/** Phone and tablet use the bottom dock + More sheet. Desktop gets the sidebar. */
export function isDesktopNavWidth(width: number): boolean {
  return width >= DESKTOP_NAV_MIN_PX;
}

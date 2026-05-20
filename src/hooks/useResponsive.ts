import { useWindowDimensions } from 'react-native';

/**
 * Hook that provides responsive breakpoints and sizing helpers.
 * Centralises all screen-size logic so every component reads the same values.
 *
 * Breakpoints (by width):
 *  - phone:  < 600px  (small Android / iPhone)
 *  - tablet: >= 600px (large Android / iPad)
 *
 * Usage:
 *   const { isPhone, isTablet, wp, hp } = useResponsive();
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  const isPhone = width < 600;
  const isTablet = width >= 600;
  const isLargeTablet = width >= 900;

  /** Width-percent: returns a value that is `pct`% of the screen width. */
  const wp = (pct: number) => (width * pct) / 100;

  /** Height-percent: returns a value that is `pct`% of the screen height. */
  const hp = (pct: number) => (height * pct) / 100;

  /**
   * Returns different values depending on the current form factor.
   * Useful for inline style overrides:
   *   fontSize: pick({ phone: 12, tablet: 16 })
   */
  function pick<T>(options: { phone: T; tablet: T; largeTablet?: T }): T {
    if (isLargeTablet && options.largeTablet !== undefined)
      return options.largeTablet;
    return isTablet ? options.tablet : options.phone;
  }

  return {
    width,
    height,
    isPhone,
    isTablet,
    isLargeTablet,
    wp,
    hp,
    pick,
  } as const;
}

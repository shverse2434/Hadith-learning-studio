/**
 * Hadith Learning Studio — Glass-Clay Hybrid Design System Tokens
 *
 * Reusable design tokens for colours, typography, spacing, border radius,
 * shadows, glass effects, button sizes, and responsive breakpoints.
 */

export const DESIGN_TOKENS = {
  colors: {
    primaryEmerald: '#145C45',
    primaryEmeraldHover: '#0E4534',
    secondarySage: '#789B83',
    darkText: '#26332D',
    mutedText: '#718078',
    mainBackground: '#F7F6F0',
    cardBackground: '#FFFFFF',
    paleSage: '#EAF0E9',
    champagneAccent: '#C5A56B',
    champagneTint: '#F5E9D3',
    errorText: '#BA1A1A',
    errorSurface: '#FFDAD6',
  },
  typography: {
    displayFont: '"Noto Serif", "Amiri", Georgia, serif',
    bodyFont: '"Manrope", "Noto Sans Bengali", system-ui, sans-serif',
    arabicFont: '"Amiri", "Noto Serif", serif',
    banglaFont: '"Noto Sans Bengali", "Manrope", sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    arabicSizeRange: { min: 18, max: 36, default: 24, step: 2 },
    banglaSizeRange: { min: 14, max: 26, default: 18, step: 1 },
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2.5rem',
    containerPadding: '2rem',
    gutter: '1.5rem',
  },
  radius: {
    sm: '0.375rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
    full: '9999px',
  },
  shadows: {
    claySoft: '0 8px 24px -4px rgba(38, 51, 45, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
    clayRaised: '0 12px 30px -6px rgba(20, 92, 69, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
    primaryButton: '0 4px 12px rgba(20, 92, 69, 0.22)',
    glassBar: '0 1px 8px rgba(0, 0, 0, 0.04)',
  },
  glass: {
    navSurface: 'bg-[#F7F6F0]/85 backdrop-blur-md border-outline-variant/30',
    contextPanel: 'bg-[#EAF0E9]/80 backdrop-blur-md border border-outline-variant/40',
  },
  buttonSizes: {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-sm',
  },
  breakpoints: {
    mobileMax: 767,
    tabletMax: 1023,
    desktopMin: 1024,
  },
} as const;

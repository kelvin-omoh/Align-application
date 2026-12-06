import React from 'react';

interface AlignLogoProps {
  size?: number;
  variant?: 'on-lemon' | 'on-dark';
}

/**
 * Custom ALIGN Geometric Mark:
 * - Twin precision struts forming a sharp architectural "A" (daily action & global travel)
 * - Clean horizontal alignment axis (balance & clarity)
 * - Apex fulcrum point (True North focus)
 */
export const AlignLogo: React.FC<AlignLogoProps> = ({
  size = 24,
  variant = 'on-lemon',
}) => {
  const strokeColor = variant === 'on-lemon' ? 'var(--ink-on-lemon)' : 'var(--accent-text)';
  const accentColor = variant === 'on-lemon' ? 'var(--ink-on-lemon)' : 'var(--ink-primary)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Apex True-North Fulcrum Dot */}
      <circle cx="32" cy="11" r="4.2" fill={strokeColor} />

      {/* Precision Geometric "A" Converging Struts */}
      <path
        d="M32 20L13 52M32 20L51 52"
        stroke={strokeColor}
        strokeWidth="6.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Horizontal Alignment Axis */}
      <path
        d="M19 40.5H45"
        stroke={accentColor}
        strokeWidth="5.4"
        strokeLinecap="round"
      />
    </svg>
  );
};

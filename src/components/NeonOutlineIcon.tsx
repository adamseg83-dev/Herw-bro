import React from 'react';

export interface NeonOutlineIconProps {
  /** Base size classes for the icon (e.g. "w-5 h-5" or "w-3.5 h-3.5"). */
  sizeClass?: string;
  /** Adjustable line stroke thickness for crisp precision icons. */
  strokeWidth?: number;
  /** Render callback receiving exact className and strokeWidth for the icon. */
  renderIcon: (className: string, strokeWidth: number) => React.ReactNode;
}

/**
 * Crisp single-stroke precision viewport icon.
 * Replaces legacy triple-stroke fake neon outlines with sharp studio vector iconography.
 */
export const NeonOutlineIcon: React.FC<NeonOutlineIconProps> = React.memo(
  ({ sizeClass = 'w-[17px] h-[17px]', strokeWidth = 1.65, renderIcon }) => {
    const sw = Math.max(1.1, Math.min(2.4, strokeWidth));
    return (
      <span className={`relative inline-flex items-center justify-center ${sizeClass} pointer-events-none hud-neon-outline-core`}>
        {renderIcon(`${sizeClass} block`, sw)}
      </span>
    );
  }
);

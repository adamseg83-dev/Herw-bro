import React from 'react';

export interface NeonOutlineOrbitProps {
  /** Use lighter visual chrome for smaller secondary bars or preview cards. */
  soft?: boolean;
  /** Hide the glowing architectural corner brackets. */
  hideCorners?: boolean;
}

/**
 * Ultra-fast GPU-composited Black · White · Emanating Red Neon frame:
 * - Dual outward-emanating red neon wave rings (transform + opacity only, 60fps locked)
 * - Crisp masked rotating red/white laser filament border
 * - Top radiant red/white hairline sheen
 * - Razor-sharp red corner accents
 */
export const NeonOutlineOrbit: React.FC<NeonOutlineOrbitProps> = React.memo(
  ({ soft = false, hideCorners = false }) => {
    return (
      <>
        {!soft && (
          <>
            <span className="neon-emanate-wave neon-emanate-wave-a" aria-hidden="true" />
            <span className="neon-emanate-wave neon-emanate-wave-b" aria-hidden="true" />
          </>
        )}
        <span className="neon-orbit-halo" aria-hidden="true" />
        <span className="neon-sweep-ribbon" aria-hidden="true" />
        {!soft && (
          <span className="neon-orbit-ring" aria-hidden="true">
            <span className="neon-orbit-spinner" />
          </span>
        )}
        {!soft && !hideCorners && (
          <span className="neon-corner-brackets" aria-hidden="true">
            <span className="neon-corner-tl" />
            <span className="neon-corner-tr" />
            <span className="neon-corner-br" />
            <span className="neon-corner-bl" />
          </span>
        )}
      </>
    );
  }
);

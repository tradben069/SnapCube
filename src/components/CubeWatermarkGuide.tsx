import React from 'react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';

interface CubeWatermarkGuideProps {
  activeFace: FaceCode;
  size?: number;
  opacity?: number;
  showTurnArrow?: boolean;
}

/**
 * Isometric 3D visual cube watermark showing the target front face color,
 * its top & right neighbor colors, plus an unmistakable directional turn arrow
 * guiding the user's physical hand rotation.
 */
export const CubeWatermarkGuide: React.FC<CubeWatermarkGuideProps> = ({
  activeFace,
  size = 86,
  opacity = 0.92,
  showTurnArrow = true,
}) => {
  const ref = APP_CONFIG.COLORS[activeFace];
  const topColor = APP_CONFIG.COLORS[ref.neighbors.top].hex;
  const rightColor = APP_CONFIG.COLORS[ref.neighbors.right].hex;
  const frontColor = ref.hex;
  const turnType = APP_CONFIG.TURN_DIRECTION_TYPE[activeFace];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      style={{ opacity }}
      aria-hidden="true"
    >
      {/* Top neighbor face */}
      <polygon
        points="22,36 62,16 102,36 62,56"
        fill={topColor}
        fillOpacity="0.90"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Front active face facing the camera (highlighted with bright white rim) */}
      <polygon
        points="22,36 62,56 62,102 22,82"
        fill={frontColor}
        fillOpacity="0.97"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* 3x3 subtle grid on active face */}
      <line x1="35.3" y1="42.7" x2="35.3" y2="88.7" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.4" />
      <line x1="48.6" y1="49.3" x2="48.6" y2="95.3" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.4" />
      <line x1="22" y1="51.3" x2="62" y2="71.3" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.4" />
      <line x1="22" y1="66.6" x2="62" y2="86.6" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.4" />

      {/* Right neighbor face */}
      <polygon
        points="62,56 102,36 102,82 62,102"
        fill={rightColor}
        fillOpacity="0.74"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* High-contrast directional rotation arrow showing exact physical cube turn */}
      {showTurnArrow && turnType === 'turn_left' && (
        <g>
          <path
            d="M 96 90 C 78 106, 42 106, 20 90"
            stroke="#0F172A"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 96 90 C 78 106, 42 106, 20 90"
            stroke="#38BDF8"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="14,85 29,84 22,98" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )}

      {showTurnArrow && turnType === 'return_tilt_down' && (
        <g>
          <path
            d="M 62 6 C 42 14, 34 32, 38 66"
            stroke="#0F172A"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 62 6 C 42 14, 34 32, 38 66"
            stroke="#38BDF8"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="39,74 30,60 46,61" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )}

      {showTurnArrow && turnType === 'flip_up_180' && (
        <g>
          <path
            d="M 40 108 C 24 84, 24 44, 48 16"
            stroke="#0F172A"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 40 108 C 24 84, 24 44, 48 16"
            stroke="#FACC15"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="54,10 39,14 50,25" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
};

interface CornerShotWatermarkProps {
  topFace: FaceCode;
  leftFace: FaceCode;
  rightFace: FaceCode;
  motion?: 'start' | 'turn_left' | 'flip_up_180' | 'turn_180';
  size?: number;
  showTurnArrow?: boolean;
}

/**
 * Isometric 3-face corner cube watermark showing all 3 active faces (Top, Front-Left, Front-Right)
 * with crisp 3x3 grid lines and an optional physical rotation arrow for the 5-photo capture workflow.
 */
export const CornerShotWatermark: React.FC<CornerShotWatermarkProps> = ({
  topFace,
  leftFace,
  rightFace,
  motion = 'start',
  size = 86,
  showTurnArrow = true,
}) => {
  const topHex = APP_CONFIG.COLORS[topFace].hex;
  const leftHex = APP_CONFIG.COLORS[leftFace].hex;
  const rightHex = APP_CONFIG.COLORS[rightFace].hex;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      {/* Top rhombus */}
      <polygon
        points="60,12 102,36 60,60 18,36"
        fill={topHex}
        fillOpacity="0.96"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Top 3x3 lines */}
      <line x1="46" y1="20" x2="88" y2="44" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="32" y1="28" x2="74" y2="52" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="74" y1="20" x2="32" y2="44" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="88" y1="28" x2="46" y2="52" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />

      {/* Left rhombus */}
      <polygon
        points="18,36 60,60 60,108 18,84"
        fill={leftHex}
        fillOpacity="0.96"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Left 3x3 lines */}
      <line x1="32" y1="44" x2="32" y2="92" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="46" y1="52" x2="46" y2="100" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="18" y1="52" x2="60" y2="76" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="18" y1="68" x2="60" y2="92" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />

      {/* Right rhombus */}
      <polygon
        points="60,60 102,36 102,84 60,108"
        fill={rightHex}
        fillOpacity="0.96"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Right 3x3 lines */}
      <line x1="74" y1="52" x2="74" y2="100" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="88" y1="44" x2="88" y2="92" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="60" y1="76" x2="102" y2="52" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="60" y1="92" x2="102" y2="68" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="1.3" />

      {/* Center shared Y corner highlight */}
      <circle cx="60" cy="60" r="3.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.6" />

      {/* Physical turn motion arrows */}
      {showTurnArrow && motion === 'turn_left' && (
        <g>
          <path d="M 96 92 C 76 110, 44 110, 22 92" stroke="#0F172A" strokeWidth="7.5" strokeLinecap="round" fill="none" />
          <path d="M 96 92 C 76 110, 44 110, 22 92" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" fill="none" />
          <polygon points="15,87 30,86 24,100" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      )}
      {showTurnArrow && motion === 'turn_180' && (
        <g>
          <path d="M 98 90 C 76 112, 44 112, 20 90" stroke="#0F172A" strokeWidth="7.5" strokeLinecap="round" fill="none" />
          <path d="M 98 90 C 76 112, 44 112, 20 90" stroke="#A855F7" strokeWidth="4" strokeLinecap="round" fill="none" />
          <polygon points="14,84 29,84 22,98" fill="#A855F7" stroke="#0F172A" strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      )}
      {showTurnArrow && motion === 'flip_up_180' && (
        <g>
          <path d="M 38 108 C 20 82, 20 42, 48 14" stroke="#0F172A" strokeWidth="7.5" strokeLinecap="round" fill="none" />
          <path d="M 38 108 C 20 82, 20 42, 48 14" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" fill="none" />
          <polygon points="55,8 40,12 50,24" fill="#FACC15" stroke="#0F172A" strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
};


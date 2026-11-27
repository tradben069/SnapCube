import React from 'react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';

interface CubeWatermarkGuideProps {
  activeFace: FaceCode;
  size?: number;
  opacity?: number;
}

/**
 * Isometric 3D visual cube watermark showing the target front face color,
 * its top neighbor face color, and its right neighbor face color — replacing cryptic U/R/L codes.
 */
export const CubeWatermarkGuide: React.FC<CubeWatermarkGuideProps> = ({
  activeFace,
  size = 86,
  opacity = 0.92,
}) => {
  const ref = APP_CONFIG.COLORS[activeFace];
  const topColor = APP_CONFIG.COLORS[ref.neighbors.top].hex;
  const rightColor = APP_CONFIG.COLORS[ref.neighbors.right].hex;
  const frontColor = ref.hex;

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
        fillOpacity="0.88"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Front active face facing the camera (highlighted with bright white rim) */}
      <polygon
        points="22,36 62,56 62,102 22,82"
        fill={frontColor}
        fillOpacity="0.96"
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
        fillOpacity="0.72"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
};

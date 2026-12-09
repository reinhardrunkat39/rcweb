import { useMemo } from 'react';
import { QrMode, QrStyleConfig } from '@/types/qr';
import { CENTER_ICONS, resolveCenterIconId } from '@/lib/qrPresets';
import { buildQrRenderSpec } from '@/lib/qrRenderer';

interface CustomQrPreviewProps {
  value: string;
  mode: QrMode;
  style: QrStyleConfig;
  className?: string;
}

export function CustomQrPreview({ value, mode, style, className }: CustomQrPreviewProps) {
  const spec = useMemo(() => {
    try {
      return buildQrRenderSpec(value, mode, style, 'live');
    } catch {
      return null;
    }
  }, [value, mode, style]);

  if (!spec) {
    return null;
  }

  const outerRadius = Math.max(1.8, spec.viewWidth * 0.065);
  const innerRadius = Math.max(1.1, spec.cardSize * 0.04);
  const iconId = resolveCenterIconId(style.centerIcon, mode);
  const iconDef = iconId ? CENTER_ICONS.find((i) => i.id === iconId) : null;

  const cx = spec.qrOffsetX + spec.matrix.size / 2;
  const cy = spec.qrOffsetY + spec.matrix.size / 2;
  const bs = spec.centerBadgeSize;
  const bx = cx - bs / 2;
  const by = cy - bs / 2;
  const br = bs * 0.28;
  const iconBox = bs * 0.64;
  const iconScale = iconBox / 24;
  const iconTx = cx - iconBox / 2;
  const iconTy = cy - iconBox / 2;
  const iconColor = style.eyeAccentColor || style.color;

  const bannerLabel = (style.frameText || 'Scan Me').slice(0, 26);
  const bannerFontSize = Math.max(2.1, spec.bannerHeight * 0.44);
  const bannerTextY = spec.bannerY + spec.bannerHeight * 0.62;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${spec.viewWidth.toFixed(2)} ${spec.viewHeight.toFixed(2)}`}
      role="img"
      aria-label="Preview QR code"
    >
      <defs>
        {style.gradientTo && (
          <linearGradient id="live-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={style.color} />
            <stop offset="100%" stopColor={style.gradientTo} />
          </linearGradient>
        )}
        {style.frameGradientTo && (
          <linearGradient id="live-frame-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={style.frameColor} />
            <stop offset="100%" stopColor={style.frameGradientTo} />
          </linearGradient>
        )}
      </defs>

      {style.frameStyle !== 'none' ? (
        <>
          <rect
            x="0"
            y="0"
            width={spec.viewWidth}
            height={spec.viewHeight}
            rx={outerRadius}
            fill={spec.frameFill}
          />
          <rect
            x={spec.cardX}
            y={spec.cardY}
            width={spec.cardSize}
            height={spec.cardSize}
            rx={innerRadius}
            fill="#ffffff"
          />
        </>
      ) : (
        <rect
          x="0"
          y="0"
          width={spec.viewWidth}
          height={spec.viewHeight}
          rx={innerRadius}
          fill="#ffffff"
        />
      )}

      <path d={spec.modulesPath} fill={spec.bodyFill} />

      {spec.eyes.map((eye) => (
        <g key={eye.pos}>
          <path d={eye.outerPath} fill={eye.outerFill} fillRule="evenodd" />
          <path d={eye.innerPath} fill={eye.innerFill} />
        </g>
      ))}

      {spec.hasLogo && (
        <g>
          <rect x={bx} y={by} width={bs} height={bs} rx={br} fill="#ffffff" />
          {style.centerIcon === 'custom' && style.customLogoDataUrl ? (
            <image
              href={style.customLogoDataUrl}
              x={bx + bs * 0.14}
              y={by + bs * 0.14}
              width={bs * 0.72}
              height={bs * 0.72}
              preserveAspectRatio="xMidYMid meet"
            />
          ) : (
            iconDef && (
              <g transform={`translate(${iconTx} ${iconTy}) scale(${iconScale})`}>
                {iconDef.paths.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke={iconColor}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            )
          )}
        </g>
      )}

      {style.frameStyle === 'banner' && (
        <text
          x={spec.viewWidth / 2}
          y={bannerTextY}
          textAnchor="middle"
          fontFamily="Manrope, Arial, sans-serif"
          fontWeight="800"
          fontSize={bannerFontSize}
          fill={style.frameTextColor}
        >
          {bannerLabel}
        </text>
      )}
    </svg>
  );
}

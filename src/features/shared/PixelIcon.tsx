import { memo } from 'react'
import { iconRegistry } from '../../content/icons'
import type { PetPalette } from '../../engine/types'

interface PixelIconProps {
  kind: 'item' | 'activity' | 'skill' | 'enemy' | 'installation' | 'pet'
  id: string
  size?: 24 | 48 | 72 | 96
  pixelScale?: 1 | 2 | 3 | 4
  palette?: PetPalette
  animate?: boolean
}

export const PixelIcon = memo(function PixelIcon({ kind, id, size = 24, pixelScale, palette = 'base', animate = false }: PixelIconProps) {
  const iconId = kind === 'pet' && palette !== 'base' ? `pet:${id}:${palette}` : `${kind}:${id}`
  const icon = iconRegistry.get(iconId)
  if (!icon) throw new Error(`Missing content icon: ${iconId}`)
  const displaySize = pixelScale === undefined ? size : icon.canvasSize * pixelScale
  return <svg className="pixel-icon" data-icon-id={iconId} data-icon-family={icon.family} width={displaySize} height={displaySize}
    viewBox={`0 0 ${icon.canvasSize} ${icon.canvasSize}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    {icon.image
      ? <>
        {animate && icon.image.idleLayers && <image className="pixel-image-wing" href={icon.image.idleLayers.back}
          x={4} y={2} width={icon.frameSize} height={icon.frameSize} preserveAspectRatio="xMidYMax meet" />}
        <image href={animate && icon.image.idleLayers ? icon.image.idleLayers.front : icon.image.src}
          x={4} y={2} width={icon.frameSize} height={icon.frameSize}
          preserveAspectRatio="xMidYMax meet" />
        {animate && icon.image.idleOverlay && <image className="pixel-image-idle" href={icon.image.idleOverlay}
          x={4} y={2} width={icon.frameSize} height={icon.frameSize} preserveAspectRatio="xMidYMax meet" />}
      </>
      : icon.paths.map((path, index) => <path key={index} d={path.d} fill={path.fill} />)}
  </svg>
})

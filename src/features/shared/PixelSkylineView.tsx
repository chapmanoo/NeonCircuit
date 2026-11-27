import { memo } from 'react'
import type { PixelSkyline } from '../../domain/PixelSkyline'

interface PixelSkylineViewProps {
  skyline: PixelSkyline
  className: string
  windowClassPrefix?: string
}

export const PixelSkylineView = memo(function PixelSkylineView({ skyline, className, windowClassPrefix = 'window' }: PixelSkylineViewProps) {
  return <svg className={className} viewBox={`0 0 ${skyline.width} ${skyline.height}`} preserveAspectRatio="xMidYMax slice"
    shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path className="skyline-silhouette" d={skyline.silhouettePath} />
    {skyline.windowPaths.map((path, index) => path && <path key={index} className={`${windowClassPrefix} ${windowClassPrefix}-${index}`} d={path} />)}
  </svg>
})

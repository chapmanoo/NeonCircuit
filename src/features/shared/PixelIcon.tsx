import { memo } from 'react'
import { iconRegistry } from '../../content/icons'

interface PixelIconProps {
  kind: 'item' | 'activity' | 'skill' | 'enemy' | 'installation'
  id: string
  size?: 24 | 48 | 72 | 96
}

export const PixelIcon = memo(function PixelIcon({ kind, id, size = 24 }: PixelIconProps) {
  const iconId = `${kind}:${id}`
  const icon = iconRegistry.get(iconId)
  if (!icon) throw new Error(`Missing content icon: ${iconId}`)
  return <svg className="pixel-icon" data-icon-id={iconId} width={size} height={size}
    viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    {icon.paths.map((path, index) => <path key={index} d={path.d} fill={path.fill} />)}
  </svg>
})

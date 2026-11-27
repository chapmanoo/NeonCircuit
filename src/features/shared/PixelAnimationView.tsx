import { memo } from 'react'
import type { CSSProperties } from 'react'
import type { PixelAnimation } from '../../domain/PixelAnimation'

interface PixelAnimationViewProps {
  animation: PixelAnimation
  scale?: number
}

/** Renders every frame side by side and steps through them with CSS, so animation costs no React renders. */
export const PixelAnimationView = memo(function PixelAnimationView({ animation, scale = 6 }: PixelAnimationViewProps) {
  const { width, height, frames } = animation
  const style = { width: width * scale, height: height * scale, '--frames': frames.length, '--cycle': `${animation.cycleMs}ms` } as CSSProperties
  return <span className="pixel-animation" style={style} data-animation-id={animation.id} aria-hidden="true">
    <svg className="pixel-animation-sheet" width={width * scale * frames.length} height={height * scale}
      viewBox={`0 0 ${width * frames.length} ${height}`} shapeRendering="crispEdges" focusable="false">
      {frames.map((paths, frame) => <g key={frame} transform={`translate(${frame * width} 0)`}>
        {paths.map((path, index) => <path key={index} d={path.d} fill={path.fill} />)}
      </g>)}
    </svg>
  </span>
})

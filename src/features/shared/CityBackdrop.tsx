import { memo } from 'react'
import { PixelSkyline } from '../../domain/PixelSkyline'
import { PixelSkylineView } from './PixelSkylineView'

const farCity = new PixelSkyline(320, 120, 7, { minimumHeight: 30, maximumHeight: 92, minimumWidth: 8, maximumWidth: 20, windowChance: .12 })
const nearCity = new PixelSkyline(320, 120, 19, { minimumHeight: 14, maximumHeight: 64, minimumWidth: 10, maximumWidth: 26, windowChance: .28 })

/** Fixed, decorative undercity backdrop rendered behind the whole interface. */
export const CityBackdrop = memo(function CityBackdrop() {
  return <div className="city-backdrop" aria-hidden="true">
    <div className="city-sky" />
    <PixelSkylineView skyline={farCity} className="city-layer city-far" />
    <PixelSkylineView skyline={nearCity} className="city-layer city-near" />
    <div className="city-rain" />
    <div className="city-haze" />
    <div className="crt-overlay" />
  </div>
})

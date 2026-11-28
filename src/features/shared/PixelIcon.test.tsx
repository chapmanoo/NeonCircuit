// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PixelIcon } from './PixelIcon'

afterEach(cleanup)

describe('PixelIcon reference artwork', () => {
  it('animates NEKO-01 with the matching base and golden artwork', () => {
    const { container, rerender } = render(<PixelIcon kind="pet" id="neko_01" animate />)
    const [image, blink] = container.querySelectorAll<SVGImageElement>('svg image')
    const src = image.getAttribute('href')
    expect(src).toContain('neko_01')
    expect(image.getAttribute('preserveAspectRatio')).toBe('xMidYMax meet')
    expect(blink.getAttribute('href')).toContain('neko_01_blink')
    expect(blink.getAttribute('class')).toBe('pixel-image-idle')
    expect(container.querySelector('svg path')).toBeNull()

    rerender(<PixelIcon kind="pet" id="neko_01" palette="golden" animate />)
    const [golden, goldenBlink] = container.querySelectorAll<SVGImageElement>('svg image')
    expect(golden.getAttribute('href')).toContain('neko_01_golden')
    expect(golden.getAttribute('href')).not.toBe(src)
    expect(goldenBlink.getAttribute('href')).toBe(blink.getAttribute('href'))

    rerender(<PixelIcon kind="pet" id="neko_01" palette="golden" />)
    expect(container.querySelectorAll('svg image')).toHaveLength(1)
  })

  it('continues rendering grid-based pets as paths', () => {
    const { container } = render(<PixelIcon kind="pet" id="green_slime" />)
    expect(container.querySelector('svg image')).toBeNull()
    expect(container.querySelector('svg path')).not.toBeNull()
  })

  it('uses the reference-based Nova Ferret artwork for both palettes', () => {
    const { container, rerender } = render(<PixelIcon kind="pet" id="nova_ferret" animate />)
    const svg = container.querySelector('svg')!
    const base = svg.querySelector('image')!
    const baseSrc = base.getAttribute('href')
    expect(svg.getAttribute('data-icon-family')).toBe('ferret')
    expect(baseSrc).toContain('nova_ferret')
    expect(base.getAttribute('preserveAspectRatio')).toBe('xMidYMax meet')
    expect(svg.querySelector('path')).toBeNull()

    rerender(<PixelIcon kind="pet" id="nova_ferret" palette="golden" animate />)
    const golden = container.querySelector('svg image')!
    expect(golden.getAttribute('href')).toContain('nova_ferret_golden')
    expect(golden.getAttribute('href')).not.toBe(baseSrc)
  })

  it('uses the matching reference and wing layers for each Cockatiel palette', () => {
    const { container, rerender } = render(<PixelIcon kind="pet" id="cockatiel" />)
    expect(container.querySelector('svg image')?.getAttribute('href')).toContain('cockatiel.png')
    expect(container.querySelectorAll('svg image')).toHaveLength(1)

    rerender(<PixelIcon kind="pet" id="cockatiel" animate />)
    let [wing, front] = container.querySelectorAll('svg image')
    expect(wing.getAttribute('href')).toContain('cockatiel_wing')
    expect(wing.getAttribute('class')).toBe('pixel-image-wing')
    expect(front.getAttribute('href')).toContain('cockatiel_front')
    expect(container.querySelector('svg path')).toBeNull()

    rerender(<PixelIcon kind="pet" id="cockatiel" palette="golden" animate />)
    ;[wing, front] = container.querySelectorAll('svg image')
    expect(wing.getAttribute('href')).toContain('cockatiel_golden_wing')
    expect(front.getAttribute('href')).toContain('cockatiel_golden_front')

    rerender(<PixelIcon kind="pet" id="cockatiel" palette="golden" />)
    expect(container.querySelector('svg image')?.getAttribute('href')).toContain('cockatiel_golden.png')
    expect(container.querySelectorAll('svg image')).toHaveLength(1)
  })
})

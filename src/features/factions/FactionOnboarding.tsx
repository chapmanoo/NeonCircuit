import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { lumen8 } from '../../content/npcs'
import { NpcDialogue } from '../npcs/NpcDialogue'

interface FactionOnboardingProps {
  factionName: string
  started: boolean
  onStart: () => void
  onFinish: () => void
  activeTab: string
  navigationButton: RefObject<HTMLButtonElement | null>
  mobileMenuClosed: boolean
}

export function FactionOnboarding({ factionName, started, onStart, onFinish, activeTab, navigationButton, mobileMenuClosed }: FactionOnboardingProps) {
  const action = useRef<HTMLButtonElement>(null)
  const [spotlight, setSpotlight] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const navigating = started && activeTab !== 'factions'

  useLayoutEffect(() => {
    if (!navigating) {
      action.current?.focus({ preventScroll: true })
      return
    }
    const target = navigationButton.current
    target?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    target?.focus({ preventScroll: true })
    const update = () => {
      const bounds = target?.getBoundingClientRect()
      setSpotlight(bounds && bounds.width > 0 && bounds.height > 0
        ? { top: bounds.top - 8, left: bounds.left - 8, width: bounds.width + 16, height: bounds.height + 16 }
        : null)
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [navigating, navigationButton])

  const title = lumen8.line(!started ? 'factionUnlockTitle' : navigating ? 'factionNavigationTitle' : 'factionGuideTitle')
  const instruction = !started
    ? lumen8.line('factionUnlock', { faction: factionName })
    : navigating && mobileMenuClosed ? lumen8.line('factionMobileNavigation')
      : lumen8.line(navigating ? 'factionNavigation' : 'factionGuide')

  return <>
    {!started && <div className="tutorial-shade" aria-hidden="true" />}
    {navigating && spotlight && <div className="tutorial-spotlight" style={spotlight} aria-hidden="true" />}
    <section className={`tutorial-drone tutorial-coach faction-guide${!started ? ' tutorial-intro' : ''}${navigating ? ' faction-guide-navigation' : ''}`}
      role={started ? 'region' : 'dialog'} aria-modal={!started ? true : undefined}
      aria-label={started ? 'Faction guidance' : 'Faction attention detected'}
      aria-describedby="faction-guidance-instruction"
      onKeyDown={(event) => {
        if (!started && event.key === 'Tab') {
          const controls = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
          if (event.shiftKey && document.activeElement === controls[0]) {
            event.preventDefault()
            controls[controls.length - 1]?.focus()
          } else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) {
            event.preventDefault()
            controls[0]?.focus()
          }
        }
      }}>
      <NpcDialogue npc={lumen8} pose={!started ? 'welcome' : 'pointing'} title={title}
        instruction={instruction} instructionId="faction-guidance-instruction" />
      <div className="npc-actions">
        {!started && <button ref={action} className="train-button tutorial-highlight" onClick={onStart}>{lumen8.line('factionBegin')}</button>}
        {started && !navigating && <button ref={action} className="train-button" onClick={onFinish}>{lumen8.line('factionGuideDone')}</button>}
      </div>
      {(!started || navigating) && <button className="tutorial-skip" onClick={onFinish}>Skip faction guidance</button>}
    </section>
  </>
}

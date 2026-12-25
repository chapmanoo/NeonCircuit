import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { useGameStore } from '../../app/gameStore'
import { loadGame } from '../../engine/persistence'
import { downloadSave } from '../../engine/saveExport'

interface RenderErrorBoundaryProps {
  children: ReactNode
}

interface RenderErrorBoundaryState {
  error: Error | null
  exportFailed: boolean
}

/** Keeps a render exception from blanking the page; saves are never modified by recovery. */
export class RenderErrorBoundary extends Component<RenderErrorBoundaryProps, RenderErrorBoundaryState> {
  state: RenderErrorBoundaryState = { error: null, exportFailed: false }

  static getDerivedStateFromError(error: unknown): Partial<RenderErrorBoundaryState> {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('Render failure', error, info.componentStack)
  }

  private exportSave = async () => {
    try {
      const current = useGameStore.getState()
      const save = current.hydrated ? current.state : await loadGame()
      if (!save) throw new Error('No save available')
      downloadSave(save)
      this.setState({ exportFailed: false })
    } catch {
      this.setState({ exportFailed: true })
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return <main className="content render-failure" role="alert">
      <h1>Signal lost</h1>
      <p>Something in the interface crashed. Your save has not been changed.</p>
      <div className="npc-actions">
        <button className="train-button" type="button" onClick={() => window.location.reload()}>Reload game</button>
        <button className="train-button" type="button" onClick={() => void this.exportSave()}>Export save</button>
      </div>
      {this.state.exportFailed && <p>No save could be exported.</p>}
    </main>
  }
}

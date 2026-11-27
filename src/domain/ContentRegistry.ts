import type { NamedEntity } from './ContentEntity'

export class ContentRegistry<T extends NamedEntity> {
  private readonly entries = new Map<string, T>()

  constructor(entries: readonly T[] = []) {
    entries.forEach((entry) => this.add(entry))
  }

  add(entry: T): void {
    if (this.entries.has(entry.id)) throw new Error(`Duplicate content id: ${entry.id}`)
    this.entries.set(entry.id, entry)
  }

  get(id: string): T | undefined {
    return this.entries.get(id)
  }

  has(id: string): boolean {
    return this.entries.has(id)
  }

  all(): T[] {
    return [...this.entries.values()]
  }
}

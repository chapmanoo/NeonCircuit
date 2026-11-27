export interface NamedEntity {
  readonly id: string
  readonly name: string
  readonly description: string
}

export abstract class ContentEntity implements NamedEntity {
  abstract readonly id: string
  abstract readonly name: string
  abstract readonly description: string

  validate(): string[] {
    const errors: string[] = []
    if (!this.id) errors.push('id is required')
    if (!this.name) errors.push('name is required')
    return errors
  }
}

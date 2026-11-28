import type { PatchNote } from '../../content/patchNotes'

export function PatchNotes({ notes }: { notes: PatchNote[] }) {
  return <>
    {notes.map((note) => <section className="patch-release" key={note.version}>
      <h3>Version {note.version} - {note.title}</h3>
      <ul>{note.changes.map((change) => <li key={change}>{change}</li>)}</ul>
    </section>)}
  </>
}

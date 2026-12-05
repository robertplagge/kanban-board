export default function Avatar({ name }: { name: string }) {
  return (
    <span className="ui-avatar" aria-hidden="true">
      {(name.trim()[0] ?? 'U').toUpperCase()}
    </span>
  )
}

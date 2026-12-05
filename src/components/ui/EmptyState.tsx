import Icon from './Icon'

export default function EmptyState({ text }: { text: string }) {
  return (
    <div className="ui-empty">
      <Icon name="upload" size={24} />
      <p>{text}</p>
    </div>
  )
}

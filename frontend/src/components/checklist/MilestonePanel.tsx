import { useTranslation } from 'react-i18next'
import type { MilestoneGroup } from '@/types/models'
import { ChecklistItemRow } from './ChecklistItemRow'

export function MilestonePanel({
  group,
  onToggle,
}: {
  group: MilestoneGroup
  onToggle: (id: string, completed: boolean) => void
}) {
  const { t } = useTranslation()
  if (group.items.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{t('checklistPage.milestoneEmpty')}</p>
  }
  const items = [...group.items].sort((a, b) => a.sort_order - b.sort_order)
  return (
    <ul>
      {items.map((item) => (
        <ChecklistItemRow key={item.id} item={item} onToggle={(done) => onToggle(item.id, done)} />
      ))}
    </ul>
  )
}

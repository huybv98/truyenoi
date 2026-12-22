import Form from 'next/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// GET form for an admin table: the query lands in the URL, so the server page reads it and a reload keeps it.
// keep holds the other tables' page parameters; the searched table's own page parameter is left out so results start at page 1.
export function SearchForm({ id, label, value, keep, path = '/quan-tri', placeholder }: {
  id: string; label: string; value: string; keep: Record<string, string>; path?: string; placeholder?: string
}) {
  return (
    <Form action={path} className="flex items-end gap-2 pb-3" role="search">
      {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="grid flex-1 gap-1.5 md:max-w-80">
        <Label htmlFor={id}>{label}</Label>
        <Input id={id} name="q" type="search" defaultValue={value} placeholder={placeholder} />
      </div>
      <Button type="submit" variant="outline">Tìm</Button>
    </Form>
  )
}

'use client'

import type { LibraryItem } from '@truyenoi/api/types'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LibraryList } from './LibraryList'

export function LibraryTabs({ reading, following }: { reading: LibraryItem[]; following: LibraryItem[] }) {
  return (
    <Tabs defaultValue="reading" className="gap-0">
      <TabsList variant="segmented" aria-label="Tủ truyện">
        {([['reading', `Đang đọc (${reading.length})`], ['following', `Theo dõi (${following.length})`]] as const).map(([k, label]) => (
          <TabsTrigger key={k} value={k}>{label}</TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="reading"><LibraryList items={reading} tab="reading" /></TabsContent>
      <TabsContent value="following"><LibraryList items={following} tab="following" /></TabsContent>
    </Tabs>
  )
}

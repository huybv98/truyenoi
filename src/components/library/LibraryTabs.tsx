'use client'

import type { LibraryItem } from '@/lib/api/types'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LibraryList } from './LibraryList'

export function LibraryTabs({ reading, following }: { reading: LibraryItem[]; following: LibraryItem[] }) {
  return (
    <Tabs defaultValue="reading" className="gap-0">
      <TabsList variant="line" aria-label="Tủ truyện" className="h-auto w-full justify-start gap-[22px] rounded-none border-b border-bd bg-transparent p-0 px-4 md:px-7">
        {([['reading', `Đang đọc (${reading.length})`], ['following', `Theo dõi (${following.length})`]] as const).map(([k, label]) => (
          <TabsTrigger
            key={k} value={k}
            className="-mb-px h-auto min-h-11 flex-none rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-[15px] text-mu shadow-none after:hidden focus-visible:outline-2 focus-visible:outline-ac data-active:border-ac data-active:font-semibold data-active:text-ac"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="reading"><LibraryList items={reading} tab="reading" /></TabsContent>
      <TabsContent value="following"><LibraryList items={following} tab="following" /></TabsContent>
    </Tabs>
  )
}

import { requireViewer } from '@/server/session'

// Placeholder until Task 14 builds the library.
export default async function Page() {
  await requireViewer('/tu-truyen')
  return <main className="p-4"><h1 className="text-xl font-bold">Tủ truyện</h1></main>
}

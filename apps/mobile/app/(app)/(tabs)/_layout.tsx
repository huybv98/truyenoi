import { Tabs } from 'expo-router/js-tabs'
import { useRoom } from '@/listen/room'
import { HomeHeader } from '@/nav/HomeHeader'
import { TABS, TabBar } from '@/nav/TabBar'

export { ErrorScreen as ErrorBoundary } from '@/ui/ErrorScreen'

export default function TabsLayout() {
  const room = useRoom()
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ header: () => <HomeHeader />, sceneStyle: { paddingBottom: room } }}>
      {TABS.map(({ name }) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  )
}

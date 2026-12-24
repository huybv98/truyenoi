import { Tabs } from 'expo-router/js-tabs'
import { HomeHeader } from '@/nav/HomeHeader'
import { TABS, TabBar } from '@/nav/TabBar'

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ header: () => <HomeHeader /> }}>
      {TABS.map(({ name }) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  )
}

import { STORY_REPORT_REASONS } from '@truyenoi/api/content-report'
import { useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { useReported, useReportForm } from '@/ui/use-report-form'

const TITLE = 'Báo cáo truyện'

/** The small link beside "Báo vi phạm bản quyền", and its form. Not for one's own story: the server refuses that. */
export function StoryReport({ slug }: { slug: string }) {
  const { c } = useTheme()
  const path = `/api/v1/stories/${encodeURIComponent(slug)}/report`
  const reported = useReported(path)
  const [sheet, setSheet] = useState({ open: false, key: 0 })
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: reported }} disabled={reported} onPress={() => setSheet(({ key }) => ({ open: true, key: key + 1 }))} style={[styles.start, reported && styles.off]}>
        <Text style={[FONT_SIZE.body, styles.startText, { color: c.mu }]}>{reported ? 'Đã báo cáo truyện' : TITLE}</Text>
      </Pressable>
      {/* A new key for each opening: the form starts empty. */}
      <StoryReportSheet key={sheet.key} path={path} open={sheet.open} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </>
  )
}

function StoryReportSheet({ path, open, onClose }: { path: string; open: boolean; onClose: () => void }) {
  const { close, footer, content } = useReportForm({
    path,
    promise: 'Tác giả không biết ai đã báo cáo.',
    question: 'Truyện này vi phạm điều gì?',
    reasons: STORY_REPORT_REASONS,
    submit: 'Gửi báo cáo',
    thanks: 'Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét.',
    onClose,
  })
  return <Sheet open={open} title={TITLE} onClose={close} footer={footer}>{content}</Sheet>
}

const styles = StyleSheet.create({
  start: { minHeight: 44, justifyContent: 'center' },
  startText: { fontWeight: 700 },
  off: { opacity: 0.5 },
})

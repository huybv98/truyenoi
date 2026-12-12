import { atBlockLevel } from '@/lib/admin'
import { getRepo } from '@/server/repo'
import { storageUsage } from './usage'

const TEXT = {
  r2: 'Kho ảnh và audio đã dùng quá 90% gói miễn phí, hệ thống đang chặn tải lên.',
  db: 'Database đã dùng quá 90% gói miễn phí, hệ thống đang chặn lưu nội dung chương.',
  worker: 'Lượt tải ảnh và audio hôm nay đã quá 90% giới hạn của Worker, hệ thống đang chặn tải lên.',
}

// Run by the daily cleanup cron. A stored alert marks a crossing already reported, so admins hear once per crossing, not every day.
export async function checkUsageAlerts(now: string): Promise<void> {
  const repo = getRepo()
  const u = await storageUsage()
  const over = {
    r2: atBlockLevel(u.r2.imageBytes + u.r2.audioBytes, u.r2.limitBytes),
    db: atBlockLevel(u.db.usedBytes, u.db.limitBytes),
    worker: atBlockLevel(u.workerRequestsToday.used, u.workerRequestsToday.limit),
  }
  const raised = new Set(await repo.listAlerts())
  for (const kind of ['r2', 'db', 'worker'] as const) {
    if (over[kind] && !raised.has(kind)) {
      // Notify before recording: if the second write fails, the next run repeats the notice instead of never sending it.
      await repo.notifyAdmins(TEXT[kind], '/quan-tri', now)
      await repo.raiseAlert(kind, now)
    } else if (!over[kind] && raised.has(kind)) {
      await repo.clearAlert(kind)
    }
  }
}

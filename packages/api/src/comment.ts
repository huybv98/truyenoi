import { ApiClientError } from './client'

export const COMMENT_MAX = 2000

/** What a report of a comment or a review says: there is no form to choose a reason. */
export const REPORT_REASON = 'Nội dung không phù hợp'

/** Why a comment was not sent. The server's 403 (a mute, with its end) and 400 (the spam rules) say why, so they are shown as is. */
export const commentErrorText = (error: unknown): string =>
  error instanceof ApiClientError && (error.status === 400 || error.status === 403) ? error.message : 'Không gửi được bình luận, vui lòng thử lại.'

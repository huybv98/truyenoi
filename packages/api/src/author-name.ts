import type { StoryAuthor } from './types'

const PREFIX = 'Nhóm '
const NAME_MIN = 2
export const AUTHOR_NAME_MAX = 50

const clean = (name: string) => name.normalize('NFC').replaceAll('\0', '').replace(/\s+/g, ' ').trim()
// People also type the word themselves after choosing "Nhóm".
const bare = (a: StoryAuthor) => (a.kind === 'group' ? clean(a.name).replace(/^nhóm( |$)/iu, '') : clean(a.name))

/** The name readers see. It is stored whole, so lists, search and released apps show a group without knowing about groups. */
export const authorLabel = (a: StoryAuthor): string => (a.kind === 'group' ? PREFIX + bare(a) : bare(a))

/** What is wrong with the name, as a message for its field; null when nothing is. The added "Nhóm" does not count. */
export function authorNameError(a: StoryAuthor): string | null {
  const { length } = bare(a)
  return length < NAME_MIN || length > AUTHOR_NAME_MAX ? `Tên tác giả dài ${NAME_MIN}–${AUTHOR_NAME_MAX} ký tự` : null
}

/** A stored name as the form edits it. For a name that passes authorNameError and has no stray spaces, authorLabel gives the same one back. */
export function parseAuthorLabel(label: string): StoryAuthor {
  const group: StoryAuthor = { kind: 'group', name: label.slice(PREFIX.length) }
  return authorLabel(group) === label && !authorNameError(group) ? group : { kind: 'person', name: label }
}

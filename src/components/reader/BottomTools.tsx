import type { ToolItem } from './ReaderShell'

export function BottomTools({ tools, progressText }: { tools: ToolItem[]; progressText: string }) {
  return (
    <div>
      <div className="px-4 pt-2 text-center text-xs opacity-70">{progressText}</div>
      <div className="flex justify-around px-1 pb-1">
        {tools.map((t) => (
          <button
            key={t.key} type="button" aria-label={t.label} onClick={t.onSelect}
            className="flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-2xs focus-visible:outline-2 focus-visible:outline-ac"
          >
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

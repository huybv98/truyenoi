import type { ToolItem } from './ReaderShell'

export function BottomTools({ tools, progressText }: { tools: ToolItem[]; progressText: string }) {
  return (
    <div>
      <div className="px-4 pt-2 text-center text-xs opacity-70">{progressText}</div>
      <div className="flex justify-around pb-[env(safe-area-inset-bottom)]">
        {tools.map((t) => (
          <button
            key={t.key} type="button" aria-label={t.label} onClick={t.onSelect}
            className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px] focus-visible:outline-2 focus-visible:outline-ac"
          >
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

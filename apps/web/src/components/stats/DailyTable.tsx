// "2026-12-19" -> "19/12"; the year is the same on nearly every row.
const dayLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

// One row per day. Numbers are written in full: formatCount would show both 1040 and 1490 as "1k", hiding which day did better.
export function DailyTable<K extends string>({ days, columns }: { days: ({ day: string } & Record<K, number>)[]; columns: readonly (readonly [K, string])[] }) {
  // Each column's bars scale to that column's busiest day; a column of zeros draws no bars.
  const max = new Map(columns.map(([k]) => [k, Math.max(0, ...days.map((d) => d[k]))]))
  const width = (k: K, n: number) => { const top = max.get(k); return top ? (n / top) * 100 : 0 }
  return (
    <div className="mt-3.5 overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
      <table className="w-full min-w-[720px] border-collapse text-left text-body">
        <thead>
          <tr className="text-xs text-mu">
            <th scope="col" className="p-2 font-semibold">Ngày</th>
            {columns.map(([k, label]) => <th key={k} scope="col" className="p-2 font-semibold">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day} data-testid="stats-row" className="border-t border-line">
              <th scope="row" className="p-2 font-semibold tabular-nums"><time dateTime={d.day}>{dayLabel(d.day)}</time></th>
              {columns.map(([k]) => (
                <td key={k} className="p-2">
                  <span className="block tabular-nums">{d[k].toLocaleString('vi-VN')}</span>
                  <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-ac" style={{ width: `${width(k, d[k])}%` }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

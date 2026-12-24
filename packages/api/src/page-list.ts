// 1, the neighbours of the current page, and the last page; 'gap' marks skipped numbers.
export function pageList(current: number, total: number): (number | 'gap')[] {
  const nums = [...new Set([1, current - 1, current, current + 1, total])].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  nums.forEach((x, i) => {
    if (i > 0 && x - nums[i - 1] > 1) out.push('gap')
    out.push(x)
  })
  return out
}

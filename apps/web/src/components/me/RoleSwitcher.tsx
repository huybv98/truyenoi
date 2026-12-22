import { setMockRole } from '@/app/(site)/auth-actions'

const ROLES = [['reader', 'Độc giả'], ['author', 'Tác giả'], ['mod', 'Điều hành viên'], ['admin', 'Quản trị']] as const

// Server component: each button is its own form posting the server action, no client JS needed.
export function RoleSwitcher({ current }: { current: string | null }) {
  return (
    <section aria-labelledby="doi-vai-tro" className="mt-4 rounded-2xl border border-dashed border-bd p-4">
      <h2 id="doi-vai-tro" className="mb-3 text-base font-bold">Đổi vai trò (chỉ bản dữ liệu giả)</h2>
      <div className="flex flex-wrap gap-2">
        {ROLES.map(([role, label]) => (
          <form key={role} action={setMockRole.bind(null, role)}>
            <button
              type="submit" aria-pressed={current === role}
              className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11 ${current === role ? 'border-transparent bg-acs font-semibold text-ac' : 'border-line bg-sf text-mu shadow-1'}`}
            >
              {label}
            </button>
          </form>
        ))}
      </div>
    </section>
  )
}

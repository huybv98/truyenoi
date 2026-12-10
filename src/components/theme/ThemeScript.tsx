import { ACCENT_KEY, THEME_KEY } from '@/lib/theme'

// Runs before first paint so the saved theme never flashes the wrong colors.
const code = `(function(){try{var d=document.documentElement,t=localStorage.getItem('${THEME_KEY}'),a=localStorage.getItem('${ACCENT_KEY}');if(t!=='light'&&t!=='dark')t='system';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t;d.dataset.accent=(a==='emerald'||a==='amber')?a:'indigo'}catch(e){document.documentElement.dataset.theme='light';document.documentElement.dataset.accent='indigo'}})()`

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: code }} />
}

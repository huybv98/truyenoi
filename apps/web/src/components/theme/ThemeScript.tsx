'use client'

import { ACCENTS, ACCENT_KEY, THEME_KEY, THEME_PREFS } from '@truyenoi/api/theme'

// Runs before first paint so the saved theme never flashes the wrong colors.
// Valid values come from @truyenoi/api/theme so the inline script cannot drift from isThemePref/isAccent.
const code = `(function(){try{var d=document.documentElement,P=${JSON.stringify(THEME_PREFS)},A=${JSON.stringify(Object.keys(ACCENTS))},t=localStorage.getItem('${THEME_KEY}'),a=localStorage.getItem('${ACCENT_KEY}');if(P.indexOf(t)<0)t='system';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t;d.dataset.accent=A.indexOf(a)>=0?a:'indigo'}catch(e){document.documentElement.dataset.theme='light';document.documentElement.dataset.accent='indigo'}})()`

// Executable only in the server HTML. A client render (dev 404 inside a nested layout) gets text/plain, so React does not warn
// about a script it would never run; the theme is already set by then. Pattern from Next's "preventing flash before hydration" guide.
export function ThemeScript() {
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: code }} />
}

import Script from 'next/script'

// Cloudflare Web Analytics (cookieless). NEXT_PUBLIC_ is inlined at build time, so the token must be set before `pnpm build`;
// without one nothing is added (dev, e2e, the mock deploy).
export function CloudflareBeacon({ token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN }: { token?: string }) {
  if (!token) return null
  return <Script src="https://static.cloudflareinsights.com/beacon.min.js" strategy="afterInteractive" data-cf-beacon={JSON.stringify({ token })} />
}

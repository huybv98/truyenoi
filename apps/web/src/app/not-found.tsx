import { NotFoundSuggest } from '@/components/common/NotFoundSuggest'

// A div, not main: inside the site or reader layout the layout already owns the main landmark.
// An unmatched top-level URL therefore has none; it is a one-heading page, and a catch-all route to add one would turn unknown /api URLs into login redirects.
export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-8">
      <NotFoundSuggest />
    </div>
  )
}

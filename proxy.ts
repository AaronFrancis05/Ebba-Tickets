import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/',
  '/e/(.*)',
  '/t/(.*)',
  '/g/(.*)',
  '/o/(.*)',
  '/tickets',
  '/api/flutterwave/webhook'
])

// Signed-out visitors go to the app's own sign-in page, not Clerk's hosted one on
// another domain, so the whole flow stays on this site.
export default clerkMiddleware(
  async (auth, req) => {
    if (!isPublicRoute(req)) {
      await auth.protect()
    }
  },
  { signInUrl: '/sign-in', signUpUrl: '/sign-up' }
)

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}
/**
 * Loading screen for the sign-in pages, where Stack Auth's hooks suspend.
 *
 * Keep it out of `app/`. There it wraps the public pages too: Next then sends
 * "Loading..." with the real page in a hidden block that only JavaScript
 * reveals, so a crawler without JavaScript sees no content.
 */
export default function HandlerLoading() {
  return (
    <main className="grid min-h-screen place-items-center" role="status">
      <p className="font-semibold text-muted">Loading the sign-in page…</p>
    </main>
  );
}

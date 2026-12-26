import { StackProvider, StackTheme } from '@stackframe/stack';
import { stackServerApp } from '@/stack';

// Stack Auth is only loaded where someone can sign in. It used to wrap the
// root layout, which put its client bundle on the public page and, because it
// reads cookies, stopped that page from ever being cached.
export default function HandlerLayout({ children }: { children: React.ReactNode }) {
  return (
    <StackProvider app={stackServerApp}>
      <StackTheme>{children}</StackTheme>
    </StackProvider>
  );
}

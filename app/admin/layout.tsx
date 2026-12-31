import type { Metadata } from "next";
import { stackServerApp } from "@/stack";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StackProvider, StackTheme } from "@stackframe/stack";
import { isAdminEmail } from "@/lib/security/admin";
import { getAdminSession } from "@/lib/security/session";
import pool from "@/lib/db";
import AdminNav from "./components/AdminNav";
import type { SectionRow } from "./sections";
import "./studio.css";

export const dynamic = "force-dynamic";

async function getSections(): Promise<SectionRow[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const res = await pool.query(
      "SELECT section_key, sort_order, is_visible, updated_at FROM content_sections ORDER BY sort_order ASC"
    );
    return res.rows;
  } catch (error) {
    // The nav degrades to the config links rather than taking the CMS down.
    console.error("Could not load section list for admin nav:", error);
    return [];
  }
}

// The public title must not be on a CMS tab. Each screen adds its own name
// with adminTitle() from ./sections.
export const metadata: Metadata = {
  title: { absolute: "Portfolio CMS" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await getAdminSession();

  if (!user) {
    redirect("/handler/sign-in?redirect_url=" + encodeURIComponent("/admin"));
  }

  // The same test the API routes use, so the pages and the data cannot differ.
  if (!isAdmin) {
    // A listed address that Stack Auth has not verified: the owner of a second
    // admin account can repair this alone.
    const unverified = isAdminEmail(user.primaryEmail);
    return (
      <div className="studio flex min-h-screen items-center justify-center p-6">
        <div className="studio-card max-w-sm p-7 text-center">
          <p className="studio-meta text-[var(--danger)]">Access denied</p>
          <h1 className="mt-3 text-[17px] font-semibold tracking-[-0.01em]">
            {unverified ? "Verify your email address first." : "This CMS is restricted to the site owner."}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--muted)]">
            {unverified
              ? "This address is on the admin list, but it is not verified. Verify it in your account settings, then open the CMS again."
              : "You are signed in, but this account is not on the admin list."}
          </p>
          {unverified ? (
            <Link href="/handler/account-settings" className="studio-btn studio-btn-primary mt-5">
              Open account settings
            </Link>
          ) : null}
          <p className="studio-meta mt-5 border-t border-[var(--line-soft)] pt-4">
            {user.primaryEmail}
          </p>
        </div>
      </div>
    );
  }

  const sections = await getSections();

  const clientUser = {
    displayName: user.displayName,
    primaryEmail: user.primaryEmail,
  };

  return (
    <StackProvider app={stackServerApp}>
      <StackTheme>
        <div className="studio min-h-screen">
          <a href="#admin-main" className="studio-skip">
            Skip to content
          </a>
          <AdminNav user={clientUser} sections={sections} />
          {/* Bottom padding clears the mobile nav bar; the left offset clears
              the desktop rail plus its inset. */}
          <main id="admin-main" tabIndex={-1} className="md:ml-[268px] focus:outline-none">
            <div className="studio-container mx-auto px-4 pb-28 pt-6 sm:px-6 md:pb-10 md:pr-6 md:pt-8">
              {children}
            </div>
          </main>
        </div>
      </StackTheme>
    </StackProvider>
  );
}

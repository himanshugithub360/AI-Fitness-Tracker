import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#snap", label: "Features" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];

/** "Open app" for signed-in people, "Log in" and "Start free" for everyone else. */
async function AccountLinks() {
  // Who is signed in differs per visitor, so this part renders per request.
  await connection();
  const user = await getCurrentUser();
  if (user) {
    return (
      <Link href="/app" className={cn(buttonVariants({ size: "sm" }), "rounded-full")}>
        Open app <ArrowRight />
      </Link>
    );
  }
  return <SignedOutLinks />;
}

function SignedOutLinks() {
  return (
    <>
      <Link
        href="/login"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "hidden sm:inline-flex")}
      >
        Log in
      </Link>
      <Link href="/signup" className={cn(buttonVariants({ size: "sm" }), "rounded-full")}>
        Start free
      </Link>
    </>
  );
}

export function LandingHeader() {
  return (
    <header className="border-border/40 bg-background/60 fixed inset-x-0 top-0 z-40 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          APEX<span className="text-ember">.</span>
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:text-foreground rounded-full px-3 py-2 text-sm font-semibold transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Suspense fallback={<SignedOutLinks />}>
            <AccountLinks />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

/** The main call to action: the app for signed-in people, sign-up for everyone else. */
async function PrimaryAction() {
  await connection();
  const user = await getCurrentUser();
  return user ? (
    <Link href="/app" className={cn(buttonVariants({ size: "lg" }), "rounded-full")}>
      Open your dashboard <ArrowRight />
    </Link>
  ) : (
    <StartFree />
  );
}

function StartFree() {
  return (
    <Link href="/signup" className={cn(buttonVariants({ size: "lg" }), "rounded-full")}>
      Start free <ArrowRight />
    </Link>
  );
}

export function PrimaryCta() {
  return (
    <Suspense fallback={<StartFree />}>
      <PrimaryAction />
    </Suspense>
  );
}

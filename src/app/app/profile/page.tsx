import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { DeleteAccountForm, ProfileForm } from "@/components/profile/profile-forms";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { safeTimezone } from "@/lib/dates/tz";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile | APEX" };

export default function ProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent />
      </Suspense>
    </main>
  );
}

async function ProfileContent() {
  // Each person's details are different, so skip prerendering.
  await connection();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, units, timezone, onboarded")
    .eq("id", user.id)
    .maybeSingle();
  if (profile && !profile.onboarded) redirect("/onboarding");

  const timezones = Intl.supportedValuesOf("timeZone");

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold sm:text-5xl">Profile</h1>
        <p className="text-muted-foreground">{user.email}</p>
      </div>

      <section
        aria-labelledby="settings-title"
        className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
      >
        <h2 id="settings-title" className="text-2xl font-bold">
          Settings
        </h2>
        <ProfileForm
          displayName={profile?.display_name ?? ""}
          units={profile?.units === "imperial" ? "imperial" : "metric"}
          timezone={safeTimezone(profile?.timezone)}
          timezones={timezones}
        />
      </section>

      <section
        aria-labelledby="plan-title"
        className="glass flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      >
        <h2 id="plan-title" className="text-2xl font-bold">
          Your plan
        </h2>
        <p className="text-muted-foreground text-sm">
          Changed your weight, activity or goal? Answer the setup questions again to get fresh
          calorie and macro targets.
        </p>
        <div>
          <Link href="/onboarding" className={buttonVariants({ variant: "outline" })}>
            Recalculate my plan
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="data-title"
        className="glass flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      >
        <h2 id="data-title" className="text-2xl font-bold">
          Your data
        </h2>
        <p className="text-muted-foreground text-sm">
          Your data belongs to you. Download it any time, in a format you can open anywhere.
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { type: "all", label: "Everything (JSON)" },
            { type: "food", label: "Food log (CSV)" },
            { type: "activity", label: "Activity log (CSV)" },
          ].map((item) => (
            <a
              key={item.type}
              href={`/app/profile/export?type=${item.type}`}
              download
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <Download /> {item.label}
            </a>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="danger-title"
        className="border-destructive/40 bg-destructive/5 flex flex-col gap-4 rounded-3xl border p-5 sm:p-6"
      >
        <h2 id="danger-title" className="text-destructive text-2xl font-bold">
          Delete account
        </h2>
        <DeleteAccountForm />
      </section>
    </>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your profile">
      <div className="h-12 w-44 animate-pulse rounded-xl bg-white/10" />
      <div className="h-80 w-full animate-pulse rounded-3xl bg-white/5" />
      <div className="h-32 w-full animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}

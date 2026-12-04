import { LandingHeader } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Poster } from "@/components/landing/poster";
import { StoryStage } from "@/components/landing/story-stage";
import { BEATS } from "@/lib/landing/story";

export default function Home() {
  return (
    <>
      <StoryStage poster={<Poster />} />
      <LandingHeader />
      <main className="relative">
        <Hero />
        {BEATS.slice(1).map((beat, index) => (
          <section
            key={beat.id}
            id={beat.id}
            data-beat={index + 1}
            className="mx-auto flex min-h-svh w-full max-w-6xl items-center px-6"
          >
            <h2 className="max-w-md text-5xl font-bold">{beat.id}</h2>
          </section>
        ))}
        <div className="h-svh" />
      </main>
    </>
  );
}

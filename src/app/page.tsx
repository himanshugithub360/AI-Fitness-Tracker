import { LandingHeader } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Poster } from "@/components/landing/poster";
import { StorySections } from "@/components/landing/story-sections";
import { StoryStage } from "@/components/landing/story-stage";

export default function Home() {
  return (
    <>
      <StoryStage poster={<Poster />} />
      <LandingHeader />
      <main className="relative">
        <Hero />
        <StorySections />
        <div className="h-svh" />
      </main>
    </>
  );
}

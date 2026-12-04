import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "@/lib/site";
import { LandingHeader } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Poster } from "@/components/landing/poster";
import { LandingFooter, ProductSections } from "@/components/landing/product-sections";
import { StorySections } from "@/components/landing/story-sections";
import { StoryStage } from "@/components/landing/story-stage";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export default function Home() {
  return (
    <>
      <StoryStage poster={<Poster />} />
      <LandingHeader />
      <main className="relative">
        <Hero />
        <StorySections />
        <ProductSections />
      </main>
      <LandingFooter />
    </>
  );
}

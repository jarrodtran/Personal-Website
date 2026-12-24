import { About } from "@/components/sections/about";
import { Approach } from "@/components/sections/approach";
import { Hero } from "@/components/sections/hero";
import { Library } from "@/components/sections/library";
import { SelectedWork } from "@/components/sections/selected-work";
import { Writing } from "@/components/sections/writing";
import { site } from "@/content/site";
import { homeJsonLd, jsonLdHtml } from "@/lib/json-ld";
import { homeMetadata } from "@/lib/metadata";
import { loadWritingResult } from "@/lib/writing";

export const metadata = homeMetadata;

export default async function Home() {
  const result = await loadWritingResult(site.substack);
  if (!result.ok) {
    console.error(`writing feed: ${result.reason}`);
  }
  const unavailable = !result.ok && result.hasUnshownPosts;
  // Until the first essay is out, an empty Writing section should not sit
  // near the top of the page. The work leads instead, About follows with the
  // email address, and Writing waits below them. Writing moves back up on the
  // first build that lists a post.
  const leadWithWriting = result.posts.length > 0 || unavailable;
  const writing = <Writing posts={result.posts} unavailable={unavailable} />;

  return (
    <div
      data-testid="home-prose"
      className="w-full max-sm:[--spacing-section:1.75rem]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(homeJsonLd) }}
      />
      <Hero latest={result.posts[0]} />
      {leadWithWriting ? (
        <>
          {writing}
          <About />
          <SelectedWork />
        </>
      ) : (
        <>
          <SelectedWork />
          <About />
          {writing}
        </>
      )}
      <Approach />
      <Library />
    </div>
  );
}

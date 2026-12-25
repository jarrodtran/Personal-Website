import { Ask } from "@/components/chat/ask";
import { OldAnchors } from "@/components/old-anchors";
import { Career } from "@/components/sections/career";
import { Facts } from "@/components/sections/facts";
import { Questions } from "@/components/sections/questions";
import { Writing } from "@/components/sections/writing";
import { site } from "@/content/site";
import { chatData } from "@/lib/chat/data";
import { homeJsonLd, jsonLdHtml } from "@/lib/json-ld";
import { homeMetadata } from "@/lib/metadata";
import { loadWritingResult } from "@/lib/writing";

export const metadata = homeMetadata;

export default async function Home() {
  const result = await loadWritingResult(site.substack);
  if (!result.ok) {
    console.error(`writing feed: ${result.reason}`);
  }
  const data = chatData(result.posts[0]);
  // Essays join the page with the first one. Until then /writing/ and the chat
  // say it is coming.
  const showWriting =
    result.posts.length > 0 || (!result.ok && result.hasUnshownPosts);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(homeJsonLd) }}
      />
      <OldAnchors />
      <div className="ask">
        <Ask data={data} />
      </div>
      {showWriting ? (
        <Writing
          posts={result.posts}
          unavailable={!result.ok && result.hasUnshownPosts}
        />
      ) : null}
      <div className="ask">
        <Facts data={data} />
        <Career />
        <Questions data={data} />
      </div>
    </>
  );
}

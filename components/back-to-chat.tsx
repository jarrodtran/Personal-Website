import { Go } from "@/components/go";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";

export function BackToChat() {
  return (
    <a className="backl" href={withBasePath("/")}>
      <Go />
      Back to {site.positioning.chatName}
    </a>
  );
}

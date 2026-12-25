import { Go } from "@/components/go";
import { withBasePath } from "@/lib/base-path";

export function BackToChat() {
  return (
    <a className="backl" href={withBasePath("/")}>
      <Go />
      Back to the chat
    </a>
  );
}

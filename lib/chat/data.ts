import type { ChatData } from "@/content/answers";
import {
  coverPath,
  currentlyReading,
  libraryBooks,
  libraryCategories,
} from "@/content/library";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import type { WritingPost } from "@/lib/writing";

/** What the chat knows about the library and the essays. Ships to the browser, so it stays small. */
export function chatData(latest?: WritingPost): ChatData {
  return {
    books: libraryBooks.map((book) => [
      book.title,
      book.author,
      libraryCategories.indexOf(book.category),
    ]),
    cats: [...libraryCategories],
    links: {
      email: site.contact.email,
      linkedin: site.contact.linkedin,
      x: site.contact.x,
      substack: site.substack.url,
    },
    reading: currentlyReading().map((book) => {
      const cover = coverPath(book);
      return {
        title: book.title,
        author: book.author,
        ...(cover ? { src: withBasePath(cover) } : {}),
      };
    }),
    ...(site.chat.unansweredUrl
      ? { unansweredUrl: site.chat.unansweredUrl }
      : {}),
    ...(latest
      ? {
          latest: {
            title: latest.title,
            href: latest.path ? withBasePath(latest.path) : latest.href,
          },
        }
      : {}),
  };
}

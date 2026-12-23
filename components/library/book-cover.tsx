import { cn } from "@/lib/cn";

/**
 * One cover in a fixed 2:3 box, so lazy images never shift the layout. Books
 * without a cover get a typeset tile: title in the display face, author below.
 */
export function BookCover({
  title,
  author,
  src,
  alt = "",
  eager = false,
  compact = false,
  className,
}: {
  title: string;
  author?: string;
  /** Base-path-prefixed cover URL. */
  src?: string;
  /** Empty when the title is printed next to the cover. */
  alt?: string;
  eager?: boolean;
  /** For covers about 4rem wide: a book without a cover sets its title up the spine. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "bg-surface border-border relative block aspect-[2/3] w-full overflow-hidden border",
        className,
      )}
    >
      {src ? (
        // A static export serves covers as plain files; next/image would not
        // add the base path to a string src.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          width={400}
          height={600}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={eager ? undefined : "low"}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <span
          aria-hidden={alt ? undefined : true}
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-2 text-center [overflow-wrap:anywhere]",
            compact ? "p-1" : "p-3",
          )}
        >
          <span
            className={cn(
              "font-display text-small",
              // A small tile sets the title up the spine, like the shelf.
              compact
                ? "max-h-full rotate-180 [writing-mode:vertical-rl]"
                : "leading-tight",
            )}
          >
            {title}
          </span>
          {author ? (
            <>
              <span aria-hidden="true" className="bg-border-control h-px w-6" />
              <span className="text-muted-foreground text-[0.6875rem] leading-tight">
                {author}
              </span>
            </>
          ) : null}
        </span>
      )}
    </span>
  );
}

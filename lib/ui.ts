export const tap = "inline-flex min-h-11 items-center";
const tapCenter = `${tap} justify-center`;
const btn = `${tapCenter} gap-2 rounded-full px-5 text-small font-medium transition-colors`;
export const btnPrimary = `${btn} bg-accent text-accent-foreground hover:bg-accent-hover`;
export const btnGhost = `${btn} border border-border-control hover:border-foreground`;
export const textAction = `${tap} gap-1 text-accent font-medium hover:underline`;

/** Names a case study's number, so it glides from the list to its page. */
export const caseFigure = (slug: string) => ({
  viewTransitionName: `figure-${slug}`,
  viewTransitionClass: "figure",
});

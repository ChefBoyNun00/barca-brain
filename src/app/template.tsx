import { PageTransition } from "@/components/PageTransition";

/**
 * Wraps every page, and is rebuilt on each navigation, so its animations replay every time you
 * change page: a night-blue curtain with the crest's colours lifts away, and the page settles in
 * under it (.curtain in premium.css). After a swipe the page slides in from the side instead.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}

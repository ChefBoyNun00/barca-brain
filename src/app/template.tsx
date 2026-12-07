import { PageTransition } from "@/components/PageTransition";

/**
 * Wraps every page, and is rebuilt on each navigation, so its entrance plays every time you change
 * page: a short fade under a header that stays put, or a slide after a swipe (premium.css, 2c).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}

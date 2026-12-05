/**
 * Re-renders on every navigation so each page gets the shared entrance motion.
 * Opacity only: a transform here would create a containing block and break
 * fixed-position booking docks and bottom navs while the animation runs.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

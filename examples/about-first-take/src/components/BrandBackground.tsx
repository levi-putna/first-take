import { AbsoluteFill } from "first-take";
import { theme } from "./theme";

/**
 * Solid First Take plum canvas. Lives on its own track under the splash logo.
 */
export default function BrandBackground() {
  return <AbsoluteFill style={{ backgroundColor: theme.plum }} />;
}

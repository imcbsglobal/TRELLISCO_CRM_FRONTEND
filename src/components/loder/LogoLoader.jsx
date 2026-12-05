// Kept so every existing <LogoLoader /> in the project shows the bars loader (see BarsLoader.jsx for the Uiverse credit).
// You can import BarsLoader directly in new code.
//   <LogoLoader />              fills the space it is in (a page, a card, a side panel)
//   <LogoLoader fullscreen />   covers the whole screen
import BarsLoader from "./BarsLoader";

export default function LogoLoader({ fullscreen = false, label = "Loading" }) {
  return <BarsLoader fullscreen={fullscreen} label={label} />;
}
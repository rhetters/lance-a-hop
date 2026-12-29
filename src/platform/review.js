// The page of the game's store where a player can write a review.
import { inApp, onIPhone } from './home.js';

// The number Apple gives the app once it is entered in App Store Connect. Until it is filled in here, an iPhone has no page to go to.
const APPLE = '';
const PAGE = onIPhone ? APPLE && `https://apps.apple.com/app/id${APPLE}?action=write-review` : 'https://play.google.com/store/apps/details?id=com.lanceahop.game';

// False where there is no store to go to.
export function openReview() {
  if (!inApp || !PAGE) return false;
  window.open(PAGE, '_blank', 'noopener');
  return true;
}

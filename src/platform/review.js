// The page of the game's store where a player can write a review.
import { inApp, onIPhone } from './home.js';

// The number Apple gives the app in App Store Connect.
const APPLE = '6853829099';
const PAGE = onIPhone ? `https://apps.apple.com/app/id${APPLE}?action=write-review` : 'https://play.google.com/store/apps/details?id=com.lanceahop.game';

// How long the store may take to come up over the game, in milliseconds.
const COMES = 2500;

// Answers false where there is no store to go to, or none came. The app hands the page to the phone, which opens its
// store with it: no window comes back to tell by, but the game goes out of sight.
export async function openReview() {
  if (!inApp) return false;
  return new Promise((done) => {
    const end = (came) => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', gone);
      done(came);
    };
    const gone = () => document.hidden && end(true);
    const timer = setTimeout(end, COMES, false);
    document.addEventListener('visibilitychange', gone);
    window.open(PAGE, '_blank', 'noopener');
  });
}

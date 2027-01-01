// Android's back button: presses whichever button on the screen leads one step back.

// From what lies on top to what lies beneath.
const WAYS = [
  'note-back', 'notice-back', 'kingdom-back', 'reset-no', 'settings-back', 'race-pick-back', 'pick-back', 'map-close', 'map-back', 'end-no', 'resume',
  'race-leave', 'skip', 'lore-skip', 'side-back', 'to-hall', 'won-home', 'people-back', 'village-back',
];
// Questions about gold and quests want an answer, so back does nothing there.
const ASKS = ['ask', 'return'];

const $ = (id) => document.getElementById(id);
const seen = (id) => $(id).getClientRects().length > 0;

// False if there is nowhere to go back to.
export function stepBack() {
  if (ASKS.some(seen)) return true;
  const way = WAYS.find(seen);
  if (way) {
    $(way).click();
    return true;
  }
  if ($('app').classList.contains('on-menu') || !seen('crest')) return false;
  $('crest').click();
  return true;
}

// The slip that opens over the page for gifts, to write the maker a note.
import { NOTE_MOST } from '../data/notices.js';

const $ = (id) => document.getElementById(id);

const ASK = 'What do you like, and what could be better? Please leave out names and other private things.';

// `onNote` sends the words, and gives back whether they came through.
export function createNote(onNote) {
  const [slip, word, text, left, send] = ['note', 'note-word', 'note-text', 'note-left', 'note-send'].map($);
  text.maxLength = NOTE_MOST;

  const count = () => {
    left.textContent = `${text.value.length} of ${NOTE_MOST}`;
    send.disabled = !text.value.trim();
  };
  // What was begun stays there for the next time, until it is sent.
  const close = () => {
    text.blur();
    slip.hidden = true;
  };

  function open() {
    word.textContent = ASK;
    text.hidden = left.hidden = send.hidden = false;
    slip.hidden = false;
    count();
    text.focus();
  }

  text.addEventListener('input', count);
  $('note-back').addEventListener('click', close);
  send.addEventListener('click', async () => {
    send.disabled = text.readOnly = true;
    const sent = await onNote(text.value.trim());
    send.disabled = text.readOnly = false;
    if (!sent) return void (word.textContent = 'Your words could not be sent. They are kept here, so try again soon.');
    text.value = '';
    text.hidden = left.hidden = send.hidden = true;
    word.textContent = 'Your words are on their way. Thank you.';
  });

  return { open, close };
}

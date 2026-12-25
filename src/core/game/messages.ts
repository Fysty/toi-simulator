// The week's messages, as shown in the journal.
// say(zh, en, tone, art): `art` is an optional id the UI uses to pick a picture
// (see src/ui/pixel); it never affects the rules.
import type { Message, Say } from '../types.ts';
export const sayInto = (messages: Message[]): Say => (zh, en, tone = 'info', art) => {
  messages.push(art ? { zh, en, tone, art } : { zh, en, tone });
};

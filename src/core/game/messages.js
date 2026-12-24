// The week's messages, as shown in the journal.
// say(zh, en, tone, art): `art` is an optional id the UI uses to pick a picture
// (see src/ui/pixel); it never affects the rules.
export const sayInto = (messages) => (zh, en, tone = 'info', art) => messages.push(art ? { zh, en, tone, art } : { zh, en, tone });

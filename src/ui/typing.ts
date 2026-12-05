const TYPING_TARGETS = 'input, textarea, select, [contenteditable="true"]';

/** Sant när tangenttrycket hamnar i ett fält där man skriver. */
export const isTyping = (target: EventTarget | null) =>
  target instanceof Element && target.closest(TYPING_TARGETS) !== null;

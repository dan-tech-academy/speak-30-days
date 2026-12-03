/** What a key press says about itself: enough to tell an Enter that submits from one that confirms a word. */
type KeyPress = { key: string; keyCode: number; nativeEvent: { isComposing: boolean } };

/**
 * Whether a key press in a text field is an Enter that submits. An input method (Vietnamese, Japanese, Korean,
 * Chinese) confirming a word keeps its Enter: while it composes, the event says so; Safari ends the composition
 * before that Enter's keydown and marks the key with code 229 instead.
 */
export function isSubmitEnter(event: KeyPress): boolean {
  return event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229;
}

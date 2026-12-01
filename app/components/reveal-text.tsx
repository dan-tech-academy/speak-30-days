/**
 * A line that appears word by word, each word coming into focus a beat after the one before, as the AI
 * coach's words do on Feedback. The text reads the same to assistive technology; the spaces stay text.
 */
export function RevealText({ text }: { text: string }) {
  let word = 0;
  return (
    <span className="m-words">
      {text.split(/(\s+)/).map((part, index) => (/^\s*$/.test(part)
        ? part
        : <span key={index} style={{ "--i": word++ }}>{part}</span>))}
    </span>
  );
}

/**
 * A line that appears word by word, each word coming into focus a beat after the one before, as the AI
 * coach's words do on Feedback. The text reads the same to assistive technology; the spaces stay text.
 * `start` continues the words of a part before it in the same line, such as a name kept on one line.
 */
export function RevealText({ text, start = 0 }: { text: string; start?: number }) {
  let word = start;
  return (
    <span className="m-words">
      {text.split(/(\s+)/).map((part, index) => (/^\s*$/.test(part)
        ? part
        : <span key={index} style={{ "--i": word++ }}>{part}</span>))}
    </span>
  );
}

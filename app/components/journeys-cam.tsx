/** The camera's stand-in figure, drawn where a take's picture goes. */
export function CamFigure({ fit }: { fit: "slice" | "meet" }) {
  return (
    <svg className="cam-fig" viewBox="0 0 100 100" preserveAspectRatio={`xMidYMax ${fit}`} aria-hidden="true">
      <ellipse cx="50" cy="38" rx="12.5" ry="15"></ellipse>
      <rect x="45" y="50" width="10" height="13"></rect>
      <path d="M10 100C10 77 27 62 50 62s40 15 40 38z"></path>
    </svg>
  );
}

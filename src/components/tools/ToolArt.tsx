interface ToolArtProps {
  /** On loan or still free to fill: only the painted outline is left on the board. */
  isOut?: boolean;
  className?: string;
}

/** The toolbox shown for every tool. Decorative: always show the name and status as text too. */
export function ToolArt({ isOut = false, className = "size-16" }: ToolArtProps) {
  // Drawn on a 64 x 64 grid.
  const toolbox = (
    <>
      <path fillRule="evenodd" d="M20 27v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8h-6v-7H26v7z" />
      <path fillRule="evenodd" d="M9 25h46a4 4 0 0 1 4 4v23a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V29a4 4 0 0 1 4-4zM28 35v7h8v-7z" />
    </>
  );
  return (
    <svg viewBox="-2 -2 68 68" className={className} aria-hidden>
      {isOut ? (
        <>
          {/* The thick stroke below the fill leaves one outline around all parts. */}
          <g className="fill-board-line stroke-board-line" strokeWidth="4.5" strokeLinejoin="round">
            {toolbox}
          </g>
          <g className="fill-brand">{toolbox}</g>
        </>
      ) : (
        <g className="fill-tool">{toolbox}</g>
      )}
    </svg>
  );
}

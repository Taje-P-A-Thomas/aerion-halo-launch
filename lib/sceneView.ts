/** A section's top and bottom edges relative to the viewport, as getBoundingClientRect gives them. */
export type Edges = { top: number; bottom: number };

/**
 * Which section the 3D speaker should follow right now: the last one that spans the band between
 * 45% and 55% of the viewport height, the same band the scroll triggers use ("top 55%" to
 * "bottom 45%"). Returns -1 when none does.
 *
 * The triggers only react to scrolling, so a page opened straight at an anchor such as /#reserve
 * (or resized) could leave the speaker where an earlier section put it. Checking this after each
 * layout refresh puts it beside the section actually on screen.
 */
export function sectionAtView(sections: Edges[], viewportHeight: number): number {
  const start = viewportHeight * 0.55;
  const end = viewportHeight * 0.45;
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i];
    if (s.top <= start && s.bottom >= end) return i;
  }
  return -1;
}

/**
 * Which side of the screen the speaker sits on for a scene target's x: the still picture shown
 * before the 3D scene loads (and instead of it where 3D can't run) follows this on desktop.
 */
export function sceneSide(x: number): "left" | "right" | "center" {
  return x <= -0.5 ? "left" : x >= 0.5 ? "right" : "center";
}

/** When a game ends, its save is cleared, unless it was a lesson's game (lessons never touch your saved game). */
export function clearSaveWhenGameEnds(s: { inLesson: boolean }): boolean {
  return !s.inLesson;
}

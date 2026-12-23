/** The parts of the slide player (public/slide-courses/player.js) that shell.ts uses. */
interface SlideLesson { title: string; start: number }
interface Window {
  COURSE: { lessons: SlideLesson[] };
  PLAYER: { go(slide: number): void; cur(): { L?: SlideLesson }; S: { place: number; deck: Array<{ L?: SlideLesson }> } };
}

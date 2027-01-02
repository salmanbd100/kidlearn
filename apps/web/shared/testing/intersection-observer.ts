// jsdom has no IntersectionObserver; Motion's `whileInView` (the homepage pictures) needs one to mount.
// Nothing ever intersects, so a scroll-triggered animation stays where it would start on load.
export class FakeIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds = [];

  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

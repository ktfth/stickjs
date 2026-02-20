export type StickHandler = (
  el: Element,
  param: string,
  event: Event | { type: string; entry?: IntersectionObserverEntry },
  target: Element
) => void | Promise<void>;

export interface StickInstance {
  /** Semver string, e.g. "2.0.0" */
  readonly version: string;

  /** Register a named handler. Chainable. */
  add(name: string, fn: StickHandler): this;

  /**
   * Parse a data-stick attribute value.
   * Returns { event, handler, param } or null if invalid.
   */
  parse(value: string): { event: string; handler: string; param: string } | null;

  /** Bind a single element. */
  bind(el: Element): void;

  /**
   * Scan root for [data-stick] elements and bind them.
   * Defaults to document. Chainable.
   */
  init(root?: Document | Element): this;

  /**
   * Watch root for new [data-stick] elements via MutationObserver.
   * Defaults to document.body. Chainable.
   */
  observe(root?: Element): this;
}

declare const Stick: StickInstance;
export default Stick;

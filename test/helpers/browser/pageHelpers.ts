/**
 * Injected before every document so it survives navigation: the tests read and
 * drive the page through these helpers rather than pasting a different snippet
 * into each call site.
 *
 * `setValue` goes through the prototype's own setter on purpose. Assigning
 * `input.value` from script is invisible to a framework that tracks the last
 * value it wrote, so Preact would keep rendering the old draft; calling the
 * native setter and dispatching the event the component listens for is what a
 * real keystroke ends up doing.
 */
export const PAGE_HELPERS = `
globalThis.__wb = (() => {
  const require = (selector) => {
    const element = document.querySelector(selector);
    if (element === null) throw new Error("no element matches " + selector);
    return element;
  };
  const setValue = (element, value) => {
    const prototype = element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value").set;
    setter.call(element, value);
  };
  const fire = (element, type) => {
    element.dispatchEvent(new Event(type, { bubbles: true, cancelable: false }));
  };
  return {
    require,
    text: (selector) => { const el = document.querySelector(selector); return el === null ? null : el.textContent; },
    allText: (selector) => Array.from(document.querySelectorAll(selector)).map((el) => el.textContent),
    count: (selector) => document.querySelectorAll(selector).length,
    click: (selector) => { require(selector).click(); return true; },
    focus: (selector) => { require(selector).focus(); return true; },
    blur: (selector) => { require(selector).blur(); return true; },
    fill: (selector, value) => {
      const element = require(selector);
      setValue(element, value);
      fire(element, "input");
      fire(element, "change");
      return element.value;
    },
    select: (selector, value) => {
      const element = require(selector);
      if (!(element instanceof HTMLSelectElement)) throw new Error(selector + " is not a <select>");
      if (!Array.from(element.options).some((option) => option.value === value)) {
        throw new Error(selector + " has no option " + value);
      }
      setValue(element, value);
      fire(element, "change");
      return element.value;
    },
    key: (selector, key) => {
      const element = require(selector);
      element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      return true;
    },
    checked: (selector) => require(selector).checked,
  };
})();
`;

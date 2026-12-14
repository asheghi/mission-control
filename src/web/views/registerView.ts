import type { ComponentViewDefinition } from "../shell/types";
import { views } from "./views";

/**
 * Register a component view under its route name.
 *
 * The definition is `{ kind: "component", component }`, so a registrant can
 * only ever supply a Preact renderer — there is no imperative host to mount
 * into and no teardown lifecycle for the shell to own.
 */
export function registerView(name: string, definition: ComponentViewDefinition): void {
  views[name] = definition;
}

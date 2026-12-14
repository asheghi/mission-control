import { paletteRequests } from "./paletteRequests";

export function openCommandPalette(): void {
  paletteRequests.emit(undefined);
}

import { dlopen, FFIType } from "bun:ffi";
import { loadFlock } from "./loadFlock";
import { LOCK_EX_NB } from "./LOCK_EX_NB";

// Loaded lazily and cached for the process: the FFI lookup is not free.
let flock: ((fd: number, operation: number) => number) | undefined;

export function tryLock(fd: number): boolean {
  flock ??= loadFlock((library) => dlopen(library, {
    flock: { args: [FFIType.i32, FFIType.i32], returns: FFIType.i32 },
  }).symbols.flock);
  return flock(fd, LOCK_EX_NB) === 0;
}

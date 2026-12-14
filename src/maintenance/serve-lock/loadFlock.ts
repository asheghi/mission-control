export function loadFlock(load: (library: string) => (fd: number, operation: number) => number): (fd: number, operation: number) => number {
  // Bun's FFI ships in the compiled binary; no helper process or dependency.
  // Fail closed on unsupported platforms, never fall back to a PID-only lock.
  const muslArch = ({ x64: "x86_64", arm64: "aarch64", arm: "armhf", ia32: "i386", riscv64: "riscv64" } as Record<string, string>)[process.arch] ?? process.arch;
  const libraries = process.platform === "linux" ? ["libc.so.6", "libc.so", `/lib/ld-musl-${muslArch}.so.1`]
    : process.platform === "darwin" ? ["/usr/lib/libSystem.B.dylib"] : [];
  // Runtime-only musl installations may expose only the dynamic loader, which
  // is also libc; development installations additionally provide libc.so.
  for (const library of libraries) {
    try {
      return load(library);
    } catch { /* Try the next libc; never fall back to PID-only ownership. */ }
  }
  throw new Error("cannot load flock: Workboard requires Linux or macOS libc");
}

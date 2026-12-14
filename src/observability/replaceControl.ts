/** Replace C0 control characters (including CR/LF) and DEL with `replacement`. */
export function replaceControl(value: string, replacement: string): string {
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    out += code <= 0x1f || code === 0x7f ? replacement : value.charAt(index);
  }
  return out;
}

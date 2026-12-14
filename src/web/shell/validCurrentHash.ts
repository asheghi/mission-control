export function validCurrentHash(): string {
  const candidate = location.hash;
  if (candidate === "#/board" || candidate === "#/backlog" || candidate === "#/insights" || /^#\/mine(?:\?.*)?$/.test(candidate) || /^#\/list(?:\?.*)?$/.test(candidate) || /^#\/item\/[1-9]\d*$/.test(candidate)) {
    return candidate;
  }
  return "#/backlog";
}

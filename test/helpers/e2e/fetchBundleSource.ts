/** The JavaScript bundle the executable actually serves. */
export async function fetchBundleSource(baseUrl: string): Promise<string> {
  const bundle = await fetch(`${baseUrl}/assets/app.js`);
  return await bundle.text();
}

export function urlQlikCloud(host: string): string | null {
  try {
    const url = new URL(`https://${host}`);
    return url.protocol === "https:" &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

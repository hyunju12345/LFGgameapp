export function normalizeDiscordLink(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") throw new Error("Enter a Discord invite or channel link.");
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    const invite = (url.hostname === "discord.gg" && /^\/[A-Za-z0-9-]+\/?$/.test(url.pathname)) || (["discord.com", "www.discord.com"].includes(url.hostname) && /^\/invite\/[A-Za-z0-9-]+\/?$/.test(url.pathname));
    const channel = ["discord.com", "www.discord.com"].includes(url.hostname) && /^\/channels\/\d+\/\d+\/?$/.test(url.pathname);
    if (url.protocol !== "https:" || url.username || url.password || url.port || (!invite && !channel)) throw new Error();
    url.hash = ""; url.search = "";
    return url.toString();
  } catch { throw new Error("Use a valid https://discord.gg/ invite or https://discord.com/channels/ link."); }
}

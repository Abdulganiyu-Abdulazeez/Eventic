/** Lets a guest site that is open in another tab of the same browser change colour with the dashboard. */
export interface ColourNews {
  slug: string;
  primaryColor: string;
  secondaryColor: string;
}

const NAME = "eventic-colours";

export function announceColours(news: ColourNews) {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(NAME);
  channel.postMessage(news);
  channel.close();
}

export function onColours(slug: string, change: (news: ColourNews) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = (e: MessageEvent<ColourNews>) => {
    if (e.data?.slug === slug) change(e.data);
  };
  return () => channel.close();
}

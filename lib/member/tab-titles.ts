/** Other people can see a tab's title and the browser history, so these say nothing about scams, pictures, bullying or being watched. */
const TAB_TITLES: Record<string, string> = { "something-happened": "Family next steps", "monitoring-apps": "Family app guide" };

/** What a feature's tab is called: its own title, unless that would give something away. */
export const tabTitle = (slug: string, title: string) => TAB_TITLES[slug] ?? title;

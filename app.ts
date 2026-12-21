export async function handler(): Promise<{ message: string }> {
  const articles: string = await getArticles();

  // feed into openai
  //TODO

  return { message: "Hello from crate_digest" };
}

const getArticles: () => Promise<string> = async () => {
  const RSS_URI: string = "https://news.ycombinator.com/rss";

  // grab the articles from HN RSS
  const articles: Response = await fetch(RSS_URI);
  if (!articles.ok) {
    throw new Error("Failed to fetch articles from Hacker News RSS feed");
  }

  return await articles.text();
};

import { fetchWeatherApi } from "openmeteo";

export async function handler(): Promise<{ message: string }> {
  // grab our weather data and articles
  const weatherData = await getWeather();
  const articles: string = await getArticles();

  // feed into openai
  //TODO

  return { message: "Hello from crate_digest" };
}

const getWeather = async () => {
  // set up parameters + uri from the openmeteo docs
  const PARAMS = {
    latitude: 35.4676,
    longitude: -97.5164, // oklahoma city
    hourly: "temperature_2m",
    timezone: "America/Chicago",
    forecast_days: 1,
  };
  const URL: string = "https://api.open-meteo.com/v1/forecast";

  // grab the weather
  const weatherResponses = await fetchWeatherApi(URL, PARAMS, 9);

  // grab the hourly data
  const response = weatherResponses[0];
  const hourly = response.hourly();
  if (!hourly) {
    throw new Error("No weather data returned from the Open-Meteo API...");
  }

  return {
    hourly: {
      time: Array.from(
        {
          length:
            (Number(hourly.timeEnd()) - Number(hourly.time())) /
            hourly.interval(),
        },
        (_, i) =>
          new Date(
            (Number(hourly.time()) +
              i * hourly.interval() +
              response.utcOffsetSeconds()) *
              1000,
          ),
      ),
      temperature_2m: hourly.variables(0)?.valuesArray(),
      relative_humidity_2m: hourly.variables(1)?.valuesArray(),
      precipitation: hourly.variables(2)?.valuesArray(),
      cloud_cover: hourly.variables(3)?.valuesArray(),
      wind_speed_10m: hourly.variables(4)?.valuesArray(),
      apparent_temperature: hourly.variables(5)?.valuesArray(),
    },
  };
};

const getArticles: () => Promise<string> = async () => {
  const RSS_URI: string = "https://news.ycombinator.com/rss";

  // grab the articles from HN RSS
  const articles: Response = await fetch(RSS_URI);
  if (!articles.ok) {
    throw new Error("Failed to fetch articles from Hacker News RSS feed");
  }

  return await articles.text();
};

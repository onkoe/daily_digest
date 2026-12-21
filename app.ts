import {
  GetSecretValueCommand,
  type GetSecretValueCommandOutput,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import MarkdownIt from "markdown-it";
import OpenAI from "openai";
import { fetchWeatherApi } from "openmeteo";

import systemPrompt from "./prompts/system.md";

const markdownRenderer = new MarkdownIt({ html: false });

export async function handler(): Promise<{ message: string }> {
  // grab our data
  const [weatherData, articles] = await Promise.all([
    getWeather().catch((error) => {
      console.warn("Could not load weather for the digest", error);
      return null;
    }),

    getArticles().catch((error) => {
      console.warn("Could not load articles for the digest", error);
      return null;
    }),
  ]);

  // feed it to openai
  const summary: string = await getSummary(weatherData, articles);

  // send the email
  await sendEmail(summary);
  return { message: summary };
}

const getWeather = async () => {
  // set up parameters + uri from the openmeteo docs
  const PARAMS = {
    latitude: 35.4676,
    longitude: -97.5164, // oklahoma city
    hourly: "temperature_2m",
    temperature_unit: "celsius",
    timezone: "America/Chicago",
    forecast_days: 1,
  };
  const URL: string = "https://api.open-meteo.com/v1/forecast";

  // grab the weather
  const weatherResponses = await fetchWeatherApi(URL, PARAMS, 9);

  // grab the hourly data
  const response = weatherResponses[0];
  const hourly = response?.hourly();
  const temperatures = hourly?.variables(0)?.valuesArray();
  if (!hourly || !temperatures?.some(Number.isFinite)) {
    throw new Error("No weather data returned from the Open-Meteo API...");
  }

  return {
    timezone: PARAMS.timezone,
    hourly: {
      time: Array.from(
        {
          length:
            (Number(hourly.timeEnd()) - Number(hourly.time())) /
            hourly.interval(),
        },
        (_, i) =>
          new Date((Number(hourly.time()) + i * hourly.interval()) * 1000),
      ),
      temperature_2m: Array.from(temperatures, (celsius: number) => {
        if (!Number.isFinite(celsius)) return null;

        return {
          fahrenheit: Math.round((celsius * 9) / 5 + 32),
          celsius: Math.round(celsius),
        };
      }),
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

const getSummary = async (
  weatherData: Awaited<ReturnType<typeof getWeather>> | null,
  articles: string | null,
): Promise<string> => {
  const openai = new OpenAI({
    apiKey: await getOpenAiApiKey(),
  });

  const response = await openai.responses.create({
    model: "gpt-6-luna",
    instructions: systemPrompt,
    input: JSON.stringify({ weather: weatherData, hackerNewsRss: articles }),
  });

  const markdown: string = response.output_text.trim();
  if (response.status !== "completed" || !markdown) {
    throw new Error("OpenAI didn't return a summary!");
  }

  return markdown;
};

const getOpenAiApiKey = async (): Promise<string> => {
  const secret_name = "crate-digest/openai";

  const client = new SecretsManagerClient({
    region: "us-east-2",
  });

  let response: GetSecretValueCommandOutput;

  try {
    response = await client.send(
      new GetSecretValueCommand({
        SecretId: secret_name,
        VersionStage: "AWSCURRENT",
      }),
    );
  } catch (error) {
    throw new Error(`Could not retrieve secret ${secret_name}: ${error}`);
  }

  if (!response.SecretString) {
    throw new Error(`Secret ${secret_name} is missing its secret value.`);
  }

  return response.SecretString;
};

const sendEmail = async (markdown: string): Promise<void> => {
  const client = new SESv2Client({ region: "us-east-2" });

  const response = await client.send(
    new SendEmailCommand({
      FromEmailAddress: "digest@barretts.club",
      Destination: { ToAddresses: ["contact@barretts.club"] },
      Content: {
        Simple: {
          Subject: { Data: "Daily Digest" },
          Body: {
            // use markdown for the text version, but render it out as html for
            // the html version
            Text: { Data: markdown, Charset: "UTF-8" },
            Html: { Data: markdownRenderer.render(markdown), Charset: "UTF-8" },
          },
        },
      },
    }),
  );
  console.log(`Message sent: ${response.MessageId}`);
};

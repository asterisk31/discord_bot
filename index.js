require("dotenv").config();

const { Client, GatewayIntentBits } = require("discord.js");

const SHORT_URL_SERVICE_BASE = process.env.URL_SHORTENER_BASE;
const SERVICE_EMAIL = process.env.URL_SHORTENER_EMAIL;
const SERVICE_PASSWORD = process.env.URL_SHORTENER_PASS;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

let cachedToken = null;
let tokenExpiry = null;

async function login() {
  const response = await fetch(`${SHORT_URL_SERVICE_BASE}/user/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    redirect: "manual",
    body: JSON.stringify({ email: SERVICE_EMAIL, password: SERVICE_PASSWORD }),
  });

  const setCookieHeader = response.headers.getSetCookie();
  // console.log(setCookieHeader);
  // console.log(await response.text());

  if (!setCookieHeader) {
    throw new Error("No token received in Set-Cookie header");
  }

  const tokenMatch = setCookieHeader[0].match(/token=([^;]+)/);
  if (!tokenMatch) {
    throw new Error("Could not extract token from Set-Cookie header");
  }

  cachedToken = tokenMatch[1];
  tokenExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000; // Cache for 7 days

  console.log("Successfully logged in to short URL service");
  return cachedToken;
}

async function getToken() {
  if (cachedToken && tokenExpiry && Date.now() < tokenExpiry) {
    return cachedToken;
  }
  return await login();
}

async function createShortUrl(targetUrl) {
  const token = await getToken();

  const response = await fetch(`${SHORT_URL_SERVICE_BASE}/url`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `token=${token}`,
    },
    body: JSON.stringify({ url: targetUrl }),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Short URL service error ${response.status}: ${text}`);
  }

  //console.log(text);

  const match = text.match(/(http:\/\/[^\s<]+)/);
  //console.log(match[1]);
  return match ? match[1] : text;
}

client.on("messageCreate", async (msg) => {
  if (msg.author.bot) return;

  const content = msg.content.trim();
  if (content.toLowerCase().startsWith("create")) {
    const targetUrl = content.slice("create".length).trim();

    if (!targetUrl) {
      return msg.reply(
        "Please use `create <url>`, for example: `create https://example.com`.",
      );
    }

    try {
      const shortID = await createShortUrl(targetUrl);
      //console.log(shortID);
      return msg.reply(`Generated short URL: ${shortID}`);
    } catch (error) {
      console.error("Short URL creation failed:", error);
      return msg.reply(`Unable to generate short ID: ${error.message}`);
    }
  }

  msg.reply({
    content: "Hi from bot",
  });
});

client.on("interactionCreate", (interctn) => {
  console.log(interctn);
  interctn.reply("pong");
});

client
  .login(process.env.DISCORD_TOKEN)
  .then(() => console.log("logged in"))
  .catch((e) => console.log("login failed:", e));

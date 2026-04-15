import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
import qrcodeTerminal from "qrcode-terminal";
import QRCode from "qrcode";
import path from "path";
import { config } from "../config.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("whatsapp");

let client: InstanceType<typeof Client> | null = null;

export function createWhatsAppClient(): InstanceType<typeof Client> {
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: config.whatsapp.sessionPath }),
    puppeteer: {
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    },
  });

  client.on("qr", async (qr: string) => {
    log.info("QR code received — scan with your phone:");
    qrcodeTerminal.generate(qr, { small: true });
    const pngPath = path.resolve("qr.png");
    await QRCode.toFile(pngPath, qr, { width: 512, margin: 2 });
    log.info(`QR code also saved as PNG: ${pngPath}`);
  });

  client.on("ready", () => {
    log.info("WhatsApp client is ready!");
  });

  client.on("authenticated", () => {
    log.info("Session authenticated successfully");
  });

  client.on("auth_failure", (msg: string) => {
    log.error("Authentication failed", msg);
  });

  client.on("disconnected", (reason: string) => {
    log.warn(`WhatsApp disconnected: ${reason}`);
    reconnect();
  });

  return client;
}

let reconnectAttempts = 0;
const MAX_RECONNECT_DELAY = 60_000;

async function reconnect() {
  reconnectAttempts++;
  const delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), MAX_RECONNECT_DELAY);
  log.info(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts})...`);
  await new Promise((r) => setTimeout(r, delay));

  try {
    await client?.initialize();
    reconnectAttempts = 0;
    log.info("Reconnected successfully");
  } catch (err) {
    log.error("Reconnection failed", err);
    reconnect();
  }
}

export function getClient(): InstanceType<typeof Client> {
  if (!client) throw new Error("WhatsApp client not initialized");
  return client;
}

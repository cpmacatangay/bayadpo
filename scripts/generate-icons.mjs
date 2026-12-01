import { chromium } from "@playwright/test";
import { Buffer } from "node:buffer";
import { mkdir, readFile } from "node:fs/promises";

const svg = await readFile("public/favicon.svg", "utf8");
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const outDir = "public/icons";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath:
    process.env.BAYADPO_CHROME ??
    (process.platform === "win32"
      ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
      : "/usr/bin/google-chrome"),
  headless: true,
  args: ["--no-sandbox"]
});

const icons = [
  { file: "icon-192.png", size: 192, mark: 0.72 },
  { file: "icon-512.png", size: 512, mark: 0.72 },
  { file: "icon-maskable-512.png", size: 512, mark: 0.58 },
  { file: "apple-touch-icon.png", size: 180, mark: 0.72 }
];

for (const icon of icons) {
  const page = await browser.newPage({
    viewport: { width: icon.size, height: icon.size },
    deviceScaleFactor: 1
  });
  await page.setContent(
    `<!doctype html><body style="margin:0;width:${icon.size}px;height:${icon.size}px;display:grid;place-items:center;background:#f3f5f7;"><img src="${dataUrl}" style="width:${Math.round(icon.size * icon.mark)}px;height:auto;" alt=""></body>`
  );
  await page.screenshot({ path: `${outDir}/${icon.file}`, omitBackground: false });
  await page.close();
}

await browser.close();
console.log(`Wrote ${icons.length} icons to ${outDir}`);

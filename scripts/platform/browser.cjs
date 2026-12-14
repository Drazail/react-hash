const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { once } = require("node:events");
const { Builder } = require("selenium-webdriver");
const esbuild = require("esbuild");

async function run(browser, output) {
  const bundle = await esbuild.build({ entryPoints: ["browser.js"], bundle: true, write: false,
    format: "iife", platform: "browser", minify: true, define: { "process.env.NODE_ENV": '"production"' } });
  const server = http.createServer((req, res) => {
    if (req.url === "/probe.js") {
      res.writeHead(200, { "content-type": "application/javascript" });
      res.end(bundle.outputFiles[0].contents);
    } else {
      res.writeHead(200, { "content-type": "text/html" });
      res.end('<div id="root"></div><script src="/probe.js"></script>');
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const evidence = { browser, results: [] };
  let driver;
  try {
    const builder = new Builder().forBrowser(browser);
    if (browser === "chrome") builder.setChromeOptions(new (require("selenium-webdriver/chrome").Options)().addArguments("--headless=new", "--disable-dev-shm-usage", "--no-sandbox"));
    if (browser === "firefox") builder.setFirefoxOptions(new (require("selenium-webdriver/firefox").Options)().addArguments("-headless"));
    driver = await builder.build();
    evidence.version = (await driver.getCapabilities()).get("browserVersion");
    for (const mode of ["wasm", "fallback"]) {
      await driver.get("http://127.0.0.1:" + server.address().port + "/?" + mode);
      const result = await driver.wait(() => driver.executeScript("return window.platformResult || null"), 90000);
      evidence.results.push(result);
      if (!result.ok) throw new Error(result.error);
    }
  } finally {
    fs.writeFileSync(path.resolve(output), JSON.stringify(evidence, null, 2));
    server.close();
    if (driver) await driver.quit();
  }
}
run(process.argv[2], process.argv[3]).catch(error => { console.error(error); process.exitCode = 1; });

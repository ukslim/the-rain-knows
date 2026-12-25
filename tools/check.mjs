// Does it start, and do the shaders compile? Prints every console message and the first seconds' state.
import { launch } from './chrome.mjs'; const { browser, page } = await launch(800, 600); await page.goto(process.env.URL ?? 'http://localhost:5199/'); await new Promise(r => setTimeout(r, 5000));
console.log(await page.evaluate(() => typeof piece === 'undefined' ? 'NOT STARTED: ' + document.body.innerText.slice(0, 200) : JSON.stringify(piece.stats))); await browser.close();

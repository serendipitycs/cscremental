import { chromium, type Page } from '@playwright/test';
import { serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import { copyFileSync } from 'node:fs';
const OUT = '/opt/cursor/artifacts/';
const { lateGame } = samples;
const save = (run: object, permanent: object = {}) =>
	serializeGame({ ...lateGame, run: { ...lateGame.run, ...run }, permanent: { ...lateGame.permanent, coachUnlocked: false, ...permanent } }, Date.now());
const browser = await chromium.launch();
async function open(text: string, hash: string, viewport: { width: number; height: number }, video = false) {
	const ctx = await browser.newContext({ viewport, ...(video ? { recordVideo: { dir: '/tmp/vid', size: viewport } } : {}) });
	const page = await ctx.newPage();
	page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
	page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
	await page.addInitScript(([t]) => {
		if (!localStorage.getItem('cscremental/save')) localStorage.setItem('cscremental/save', t!);
		sessionStorage.setItem('cscremental/title-seen', 'yes');
		addEventListener('DOMContentLoaded', () => {
			const c = document.createElement('div');
			c.style.cssText = 'position:fixed;z-index:2147483647;width:18px;height:18px;border-radius:50%;background:#fffc;border:2px solid #000;pointer-events:none;transform:translate(-50%,-50%);left:-40px';
			c.setAttribute('popover', 'manual');
			document.body.append(c);
			addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
		});
	}, [text]);
	await page.goto('http://127.0.0.1:5199/' + hash);
	await page.waitForTimeout(1200);
	return { ctx, page };
}
const shot = (page: Page, name: string) => page.screenshot({ path: OUT + name + '.png', fullPage: true });
const wide = { width: 1280, height: 900 }, phone = { width: 390, height: 844 };
for (const [name, size] of [['desktop', wide], ['phone', phone]] as const) {
	for (const [state, run] of [['minute-4', { tick: 2400, circuitStartTick: 2000, casesBought: 1 }], ['minute-26', { tick: 15_600, circuitStartTick: 15_100, casesBought: 19 }]] as const) {
		for (const hash of ['cases', 'cups']) {
			const { ctx, page } = await open(save(run), (hash === 'cups' ? '#team/cups' : '#cases'), size);
			await shot(page, `${hash}-${state}-${name}`);
			if (hash === 'cups') {
				await page.getByRole('button', { name: 'See what you lose and keep' }).click();
				await page.waitForTimeout(300);
				await page.screenshot({ path: `${OUT}ascend-dialog-${state}-${name}.png` });
			}
			await ctx.close();
		}
	}
}
const first = await open(serializeGame({ ...samples.readyToAscend, permanent: { ...samples.readyToAscend.permanent, coachUnlocked: false } }, Date.now()), '#cases', wide);
console.log('first run shows stock:', await first.page.locator('.case-stock').count());
await first.page.goto('http://127.0.0.1:5199/#team/cups'); await first.page.waitForTimeout(500);
console.log('first run shows payout meter:', await first.page.getByText('Renown payout').count());
await first.ctx.close();

const { ctx, page } = await open(save({ tick: 15_920, circuitStartTick: 15_500, casesBought: 20 }, { treeLevels: { ...lateGame.permanent.treeLevels, 'bulk-opening': 1 } }), '#cases', wide, true);
const click = async (l: ReturnType<Page['locator']>) => { const b = (await l.boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 25 }); await page.waitForTimeout(500); await l.click(); await page.waitForTimeout(900); };
console.log('buttons:', await page.locator('.case-actions button').allInnerTexts());
const buy = page.getByRole('button', { name: /^Buy 1 / });
const stock = page.locator('.case-stock');
console.log('before:', await stock.innerText());
await click(buy); await click(buy);
console.log('sold out:', await stock.innerText(), '| disabled:', await buy.isDisabled(), '|', await buy.innerText());
await page.waitForFunction(() => document.querySelector('.case-stock strong')?.textContent === '1', null, { timeout: 40_000 });
await page.waitForTimeout(1200);
console.log('restocked:', await stock.innerText(), '| disabled:', await buy.isDisabled());
await click(page.locator('nav a[href^="#team"]:visible').first());
await click(page.getByRole('link', { name: 'Training & cups' }).or(page.getByRole('tab', { name: 'Training & cups' })).first());
await click(page.getByRole('button', { name: 'See what you lose and keep' }));
await page.waitForTimeout(1500);
const label = await page.getByRole('button', { name: /^Ascend for/ }).innerText();
const before = await page.locator('.cups-pays').innerText();
console.log(label, '|', before.replace(/\n/g, ' '));
await click(page.getByRole('button', { name: /^Ascend for/ }));
await page.waitForTimeout(2000);
console.log('after:', (await page.locator('section[aria-labelledby="cups-ascend-title"]').innerText()).replace(/\n/g, ' '));
const v = page.video()!; await ctx.close(); copyFileSync(await v.path(), OUT + 'case-stock-and-renown-build-up.webm');
await browser.close();

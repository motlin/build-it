import {devices, expect, type Page, test} from "@playwright/test";
import {serveFonts} from "./harness/fonts.ts";

// An upright iPhone, in Chromium like the other browser tests.
const {defaultBrowserType: _, ...iPhone} = devices["iPhone 13"];
test.use(iPhone);

// Opens solo practice on The Gap and returns the page errors seen.
async function practice(page: Page): Promise<string[]>
{
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await serveFonts(page);
	await page.goto("/");
	await page.locator('button[data-n="1"]').tap();
	await page.locator("#startBtn").tap();
	await page.locator('button[data-vote="0"]').tap();
	await expect(page.locator("#round")).toHaveText("Practice · The Gap");
	return errors;
}

// Whether the element sits wholly on screen with the page and overlay scrolled to the top, as a player first sees them.
async function onScreen(page: Page, sel: string): Promise<boolean>
{
	return page.locator(sel).evaluate((el) =>
	{
		scrollTo(0, 0);
		document.getElementById("ov")!.scrollTop = 0;
		const r = el.getBoundingClientRect();
		return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
	});
}

// Whether the course canvas shows the build blocks' blue at the middle of cell (c, r).
async function blueAt(page: Page, c: number, r: number): Promise<boolean>
{
	return page.locator("#cv").evaluate(
		(cv: HTMLCanvasElement, at) =>
		{
			const x = Math.round(((at.c + 0.5) / 32) * cv.width);
			const y = Math.round(((at.r + 0.5) / 18) * cv.height);
			const [red, green, blue] = cv.getContext("2d")!.getImageData(x, y, 1, 1).data;
			return Math.abs(red! - 0x5a) < 24 && Math.abs(green! - 0x67) < 24 && Math.abs(blue! - 0xd8) < 24;
		},
		{
			c,
			r,
		},
	);
}

test("a two-player game's confirm buttons for picking and placing fit on an upright phone without scrolling", async ({
	page,
}) =>
{
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await serveFonts(page);
	await page.goto("/");
	await page.locator('button[data-n="2"]').tap();
	await page.locator("#startBtn").tap();
	for (let i = 0; i < 2; i++) await page.locator('button[data-vote="0"]').tap();
	await page.locator("#lvStart").tap();
	await page.locator("[data-pick]").first().tap();
	const pick = await onScreen(page, "#okPick");
	await page.locator("#okPick").tap();
	await page.locator("[data-pick]").first().tap();
	await page.locator("#okPick").tap();
	const box = (await page.locator("#cv").boundingBox())!;
	await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
	await expect(page.locator("#okPlace")).toBeVisible();
	expect(
		{
			pick,
			place: await onScreen(page, "#okPlace"),
		},
	).toStrictEqual(
		{
			pick: true,
			place: true,
		},
	);
	expect(errors).toStrictEqual([]);
});

test("a finger dragged on the course holds the piece above itself and drops it there", async ({page}) =>
{
	const errors = await practice(page);
	await page.locator('button[data-sel="block"]').tap();
	const box = (await page.locator("#cv").boundingBox())!;
	const cell = box.width / 32;
	// The finger ends on the middle of column 10, row 12, so the block lands a fingertip above it.
	const x = box.x + 10.5 * cell;
	const y = box.y + 12.5 * cell;
	const cdp = await page.context().newCDPSession(page);
	const touch = async (type: "touchStart" | "touchMove" | "touchEnd", tx: number, ty: number): Promise<void> =>
	{
		await cdp.send(
			"Input.dispatchTouchEvent",
			{
				type,
				touchPoints:
					type === "touchEnd"
						? []
						: [
								{
									x: tx,
									y: ty,
								},
							],
			},
		);
	};
	await touch("touchStart", x - 3 * cell, y + 2 * cell);
	await touch("touchMove", x - cell, y + cell);
	await touch("touchMove", x, y);
	await touch("touchEnd", x, y);
	const lifted = 12 - Math.round(40 / cell);
	await expect.poll(async () => blueAt(page, 10, lifted)).toBe(true);
	expect(
		{
			underFinger: await blueAt(page, 10, 12),
			whereTouchStarted: await blueAt(page, 7, lifted + 2),
		},
	).toStrictEqual(
		{
			underFinger: false,
			whereTouchStarted: false,
		},
	);
	expect(errors).toStrictEqual([]);
});

test("the run's touch buttons stay round and fit across an upright phone", async ({page}) =>
{
	const errors = await practice(page);
	await page.locator("#playBtn").tap();
	const pad = await page.locator("#pad button[data-k]").evaluateAll((bs) =>
		bs.map((b) =>
		{
			const r = b.getBoundingClientRect();
			return {
				round: Math.abs(r.width - r.height) < 1,
				fits: r.left >= 0 && r.right <= innerWidth,
			};
		}),
	);
	expect(
		{
			pad,
			padGiveUp: await page.locator("#padGive").isVisible(),
			trayGiveUp: await page.locator("#giveBtn").isVisible(),
		},
	).toStrictEqual(
		{
			pad: Array.from(
				{
					length: 4,
				},
				() => (
				{
					round: true,
					fits: true,
				}),
			),
			padGiveUp: false,
			trayGiveUp: true,
		},
	);
	expect(errors).toStrictEqual([]);
});

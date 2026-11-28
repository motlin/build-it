import {expect, it, vi} from "vite-plus/test";

vi.hoisted(() => vi.stubGlobal("window", {devicePixelRatio: 1}));
const {drawThumb} = await import("../../src/game/draw.ts");

// The fill colors drawThumb uses for a piece, in order of first use, from a canvas that only records them.
function fills(type: Parameters<typeof drawThumb>[1]): string[]
{
	const seen = new Set<string>();
	const g = new Proxy({},
	{
		get: (o, k) => (k in o ? o[k] : () => {}),
		set: (o, k, v) =>
		{
			if (k === "fillStyle") seen.add(v as string);
			o[k] = v;
			return true;
		},
	});
	drawThumb({width: 100, height: 100, getContext: () => g} as unknown as HTMLCanvasElement, type, 0);
	return [...seen];
}

it("draws the zigzag, pillar and bridge in the same blue as the plain block", () =>
{
	const blue = ["#3b43a3", "#5a67d8", "#8b96ff"];
	expect(fills("block")).toStrictEqual(blue);
	expect(
		{
			zig: fills("zig"),
			pillar: fills("pillar"),
			bridge: fills("bridge"),
		},
	).toStrictEqual(
		{
			zig: blue,
			pillar: blue,
			bridge: blue,
		},
	);
});

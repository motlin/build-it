import {expect, it, vi} from "vite-plus/test";

vi.hoisted(() =>
	vi.stubGlobal(
		"window",
		{
			devicePixelRatio: 1,
		},
	),
);
const {drawThumb} = await import("../../src/game/draw.ts");

// The fill colors drawThumb uses for a piece, in order of first use, from a canvas that only records them.
function fills(type: Parameters<typeof drawThumb>[1]): string[]
{
	const seen = new Set<string>();
	const props: Record<string, unknown> = {};
	const g = new Proxy(
		props,
		{
			get: (o, k) =>
				typeof k === "string" && k in o
					? o[k]
					: () =>
						{
						},
			set: (o, k, v) =>
			{
				if (typeof k !== "string") return false;
				if (k === "fillStyle") seen.add(String(v));
				o[k] = v;
				return true;
			},
		},
	);
	drawThumb(
		{
			width: 100,
			height: 100,
			getContext: () => g,
		} as unknown as HTMLCanvasElement,
		type,
		0,
	);
	return [...seen];
}

it("draws every shaped build block in the same blue as the plain block", () =>
{
	const blue = ["#3b43a3", "#5a67d8", "#8b96ff"];
	const shaped = ["plank", "tee", "zig", "stairs", "pillar", "arch", "bridge"] as const;
	expect(fills("block")).toStrictEqual(blue);
	expect(Object.fromEntries(shaped.map((t) => [t, fills(t)]))).toStrictEqual(
		Object.fromEntries(shaped.map((t) => [t, blue])),
	);
});

import {describe, expect, it} from "vitest";
import {AnsiVariant, type LayoutOptions, ThumbsUpVariant} from "../app-model.ts";
import {type LayoutModel, LayoutType} from "../base-model.ts";
import {getLayoutModel} from "../layout-selection.ts";
import {qwertyMapping} from "../mapping/baseMappings.ts";
import {ansiIBMLayoutModel, createAN65, createApple, splitSpaceBar} from "./ansiLayoutModel.ts";
import {
    functionRowGap,
    functionRowOffset,
    functionRowPositions,
    knobMarker,
    withFunctionRowLabels,
} from "./function-row.ts";
import {defaultTotalWidth, fillMapping, getKeyPositions} from "./layout-functions.ts";
import {xhkb13LayoutModel, xhkb14LayoutModel, xhkb15LayoutModel, xhkb16LayoutModel} from "./xhkbLayoutModel.ts";

const labels = (model: LayoutModel, split: boolean) =>
    functionRowPositions(model, split, defaultTotalWidth).map((p) => p.label);

describe("functionRowPositions", () => {
    it.each([
        [xhkb13LayoutModel, 0],
        [xhkb14LayoutModel, 1 / 3],
        [createApple(ansiIBMLayoutModel), 0.5],
        [ansiIBMLayoutModel, 2 / 3],
        [xhkb15LayoutModel, 2 / 3],
        [xhkb16LayoutModel, 0.5],
    ])("puts the leftover width of $0.name into equal gaps", (model, gap) => {
        expect(functionRowGap(model)).toBeCloseTo(gap);
    });

    it("draws Esc and F1 to F12 across the full width of the number row", () => {
        const row = functionRowPositions(ansiIBMLayoutModel, false, defaultTotalWidth);
        const numberRow = getKeyPositions(ansiIBMLayoutModel, false, fillMapping(ansiIBMLayoutModel, qwertyMapping)!)
            .filter((p) => p.row === 0);

        expect(row.map((p) => p.label)).toEqual(
            ["Esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"]
        );
        expect(row.every((p) => p.row === -functionRowOffset && p.keyCapWidth === 1)).toBe(true);
        expect(row[0].colPos).toBeCloseTo(numberRow[0].colPos);
        const lastNumberKey = numberRow[numberRow.length - 1];
        expect(row[12].colPos + 1).toBeCloseTo(lastNumberKey.colPos + lastNumberKey.keyCapWidth);
    });

    /*
        The number row of these boards splits at 7 / 6.5 / 6.5 / 7.5, while the function row would split
        at 7.33 / 6 / 6.67 / 7.33 with F6 on the right and one unit further with F6 on the left.
        The 13/2 is a tie, which keeps F6 on the right.
     */
    it.each([
        ["ANSI/IBM", splitSpaceBar(ansiIBMLayoutModel), "right"],
        ["Thumbs Up 13/2", xhkb13LayoutModel, "right"],
        ["Thumbs Up 14/3", xhkb14LayoutModel, "right"],
        ["Thumbs Up 15/4", xhkb15LayoutModel, "right"],
    ])("on a split %s, puts F6 on the %s half", (_name, model, side) => {
        const row = functionRowPositions(model, true, defaultTotalWidth);
        const pos = (label: string) => row.find((p) => p.label === label)!.colPos;
        const splitBeforeF6 = pos("F6") - pos("F5") > pos("F7") - pos("F6");
        expect(splitBeforeF6 ? "right" : "left").toBe(side);
    });

    it("puts F6 on the left half when that is where the number row splits", () => {
        const model = {...xhkb15LayoutModel, splitColumns: [8, 7, 7, 7, 5]};
        const row = functionRowPositions(model, true, defaultTotalWidth);
        const pos = (label: string) => row.find((p) => p.label === label)!.colPos;
        expect(pos("F7") - pos("F6")).toBeGreaterThan(pos("F6") - pos("F5"));
    });

    it.each([
        ["AN65", createAN65(ansiIBMLayoutModel)],
        ["Thumbs Up 16/5", xhkb16LayoutModel],
    ])("ends the row of the 16u %s with a knob flush with the number row", (_name, model) => {
        const row = functionRowPositions(model, false, defaultTotalWidth);
        const numberRow = getKeyPositions(model, false, fillMapping(model, qwertyMapping)!)
            .filter((p) => p.row === 0);
        const lastNumberKey = numberRow[numberRow.length - 1];

        expect(row.map((p) => p.label)).toEqual(
            ["Esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", knobMarker]
        );
        expect(row[13].colPos + 1).toBeCloseTo(lastNumberKey.colPos + lastNumberKey.keyCapWidth);
        // four gaps of 0.5u: before F1, F5, F9 and the knob
        expect(row[13].colPos - row[12].colPos).toBeCloseTo(1.5);
    });

    it.each([xhkb13LayoutModel, xhkb14LayoutModel, xhkb15LayoutModel, createApple(ansiIBMLayoutModel)])(
        "has no knob on the narrower $name", (model) => {
            expect(labels(model, false)).not.toContain(knobMarker);
        });

    it("keeps the key order on a split board", () => {
        expect(labels(xhkb15LayoutModel, true)).toEqual(labels(xhkb15LayoutModel, false));
    });
});

describe("withFunctionRowLabels", () => {
    it("puts `~ where Esc was", () => {
        expect(withFunctionRowLabels([["Esc", "1", "⌫"]], ansiIBMLayoutModel)).toEqual([["`~", "1", "⌫"]]);
    });

    it("gives the old spot of `~ to Delete", () => {
        expect(withFunctionRowLabels([["Esc", "1", "`~"]], ansiIBMLayoutModel)).toEqual([["`~", "1", "⌦"]]);
    });

    it("gives the old spot of `~ to Insert when Delete is already there", () => {
        expect(withFunctionRowLabels([["Esc", "`~", "⌦"]], ansiIBMLayoutModel)).toEqual([["`~", "⎀", "⌦"]]);
    });

    it("leaves the old spot of `~ blank when Delete and Insert are both there", () => {
        expect(withFunctionRowLabels([["Esc", "`~", "⌦", "⎀"]], ansiIBMLayoutModel))
            .toEqual([["`~", "", "⌦", "⎀"]]);
    });

    it("gives the old spot of `~ to what the model asks for", () => {
        const model = {...ansiIBMLayoutModel, backtickReplacement: "§"};
        expect(withFunctionRowLabels([["Esc", "`~"]], model)).toEqual([["`~", "§"]]);
    });

    it("changes nothing on a board without Esc", () => {
        const charMap = [["`~", "1", "⌫"]];
        expect(withFunctionRowLabels(charMap, ansiIBMLayoutModel)).toBe(charMap);
    });
});

describe("function row on every ANSI board", () => {
    const base = {type: LayoutType.ANSI, midShift: false, ansiWide: true, ansiSplit: false, ansiFunctionRow: true};
    const boards: Partial<LayoutOptions>[] = [
        {ansiVariant: AnsiVariant.IBM}, {ansiVariant: AnsiVariant.APPLE}, {ansiVariant: AnsiVariant.HHKB},
        {ansiVariant: AnsiVariant.AN65},
        ...[ThumbsUpVariant.TU13, ThumbsUpVariant.TU14, ThumbsUpVariant.TU15, ThumbsUpVariant.TU16]
            .map((thumbsUpVariant) => ({ansiVariant: AnsiVariant.XHKB, thumbsUpVariant})),
    ];
    it.each(boards)("moves Esc up without drawing `~, Delete or Insert twice: %o", (variant) => {
        const model = getLayoutModel({...base, ...variant} as LayoutOptions);
        const keyLabels = withFunctionRowLabels(fillMapping(model, qwertyMapping)!, model).flat();
        expect(keyLabels).not.toContain("Esc");
        for (const label of ["`~", "⌦", "⎀"]) {
            expect(keyLabels.filter((l) => l === label).length).toBeLessThanOrEqual(1);
        }
    });
});

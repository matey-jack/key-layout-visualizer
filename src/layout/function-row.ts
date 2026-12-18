/*
    The function row (Esc and F1 to F12) that the ANSI family can show above its number row.

    It exists only on screen and in the KLE export: the layout models, their frame mappings and
    everything computed from them (effort, fingering, bigrams, key levels) know nothing of it.
    So it is drawn from a key position list of its own and never joins the board's main one,
    whose rows index the model's matrices.

    Geometry: always 13 keys of 1u, plus a round 1u knob at the right end on the 16u boards, that
    span the number row's whole width. Whatever width is left over goes into equal gaps that set
    Esc apart, group F1-F12 in fours and set the knob apart, so the 13u boards have no gaps at all.
 */
import {KeyboardRows, type KeyPosition, type LayoutModel} from "../base-model.ts";
import {sum} from "../library/math.ts";
import {draws} from "../mapping/key-level-functions.ts";
import {defaultKeyColor, getKeyPositions} from "./layout-functions.ts";

// Not a label to show: it marks the position of the knob, which carries no label.
export const knobMarker = "knob";

const functionKeyGroups = [["Esc"], ["F1", "F2", "F3", "F4"], ["F5", "F6", "F7", "F8"], ["F9", "F10", "F11", "F12"]];

const numberRowWidth = (model: LayoutModel) =>
    sum(model.keyWidths[KeyboardRows.Number].map((w) => w ?? 1));

function functionRowGroups(model: LayoutModel): string[][] {
    return numberRowWidth(model) >= 16 ? [...functionKeyGroups, [knobMarker]] : functionKeyGroups;
}

// In rows of the main board: one key height plus the 0.5u gap above the number row.
export const functionRowOffset = 1.5;

export function functionRowGap(model: LayoutModel): number {
    const groups = functionRowGroups(model);
    return (numberRowWidth(model) - sum(groups.map((g) => g.length))) / (groups.length - 1);
}

/*
    On a split board, F6 (the middle key) goes to whichever half puts the split of this row
    closer to the split of the number row. A tie keeps it on the right.
 */
function functionRowSplitColumn(model: LayoutModel, gap: number, labels: (string | null)[]): number | undefined {
    if (!model.splitColumns) return undefined;
    const numberRowSplit = sum(model.keyWidths[KeyboardRows.Number].slice(0, model.splitColumns[KeyboardRows.Number]));
    // F5 and F6 are in the third group, after two gaps.
    const beforeF6 = 6 + 2 * gap;
    const beforeF7 = beforeF6 + 1;
    const f6Left = Math.abs(beforeF7 - numberRowSplit) < Math.abs(beforeF6 - numberRowSplit);
    return labels.indexOf(f6Left ? "F7" : "F6");
}

export function functionRowPositions(model: LayoutModel, split: boolean, totalWidth: number): KeyPosition[] {
    const gap = functionRowGap(model);
    const labels: (string | null)[] = [];
    const keyWidths: number[] = [];
    functionRowGroups(model).forEach((group, i) => {
        if (i > 0) {
            labels.push(null);
            keyWidths.push(gap);
        }
        labels.push(...group);
        keyWidths.push(...group.map(() => 1));
    });
    const splitColumn = functionRowSplitColumn(model, gap, labels);
    const rowModel = {
        // only the first entry is used, since this model has only one row.
        rowIndent: model.rowIndent,
        keyWidths: [keyWidths],
        splitColumns: splitColumn === undefined ? undefined : [splitColumn],
        leftHomeIndex: -1,
        rightHomeIndex: -1,
    };
    return getKeyPositions(rowModel, split, [labels], totalWidth)
        .map((pos) => ({...pos, row: -functionRowOffset}));
}

// The function row keys are coloured like the leftmost key of the number row would be with their label.
export const functionKeyColor = (model: LayoutModel, label: string) =>
    (model.keyColorClass ?? defaultKeyColor)(label, KeyboardRows.Number, 0);

/*
    With Esc in the function row, its spot in the number row gets `~ like on a full-size keyboard.
    Where the board already has `~ elsewhere, that spot is free for whatever the model asks for,
    or otherwise for Delete or Insert, whichever the board still lacks.
 */
export function withFunctionRowLabels(charMap: string[][], model: LayoutModel): string[][] {
    if (!draws(charMap, "Esc")) return charMap;
    const backtickSpot = model.backtickReplacement
        ?? ["⌦", "⎀"].find((label) => !draws(charMap, label))
        ?? "";
    return charMap.map((row) => row.map((label) =>
        label === "Esc" ? "`~"
            : label === "`~" ? backtickSpot
                : label
    ));
}

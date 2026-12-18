import {type FrameMappingEntry, keyboardSymbols, type LayoutModel, SKE_HOME} from "../base-model.ts";

export const isKeyboardSymbol = (label: string) => keyboardSymbols.includes(label);

// Let's just both allow names and symbols for some key, since this is currently only for formatting the label nicely.
const keyboardNames = [
    "Esc", "Tab", "Backspace", "CAPS", "Delete", "Enter", "Space", "Shift", "Ctrl", "Alt", "Fn", "Cmd", "Opt", "AltGr", "Menu",
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
];

export const isKeyName = (label: string) => keyboardNames.includes(label);

export const isCommandKey = (label: string) =>
    (isKeyboardSymbol(label) || isKeyName(label)) && label !== "␣" && label !== "⏎" && label !== "";

// A key that inserts a character, and thus can carry a Shift and an AltGr level. Gaps are none,
// and neither are Return and Space, which isCommandKey does count as character keys.
export const isCharacterKey = (label: string) =>
    !!label && !isKeyboardSymbol(label) && !isKeyName(label);

// The same question about a frame-mapping cell. A flexspot always ends up carrying a character, no
// matter which flex mapping fills it, so only the literal labels have to be asked; a gap carries none.
export const isFrameCharacterKey = (cell: FrameMappingEntry) =>
    typeof cell === "number" || Array.isArray(cell) || (typeof cell === "string" && isCharacterKey(cell));

// How many characters a board can carry per level. Moving keys about never changes this, so the
// plain merged map answers for the colloquialised and numberless ones too - but a nav key
// replacement does, since it takes a character key off the board.
export const characterKeyCount = (charMap: string[][]) =>
    charMap.flat().filter(isCharacterKey).length;

export function weighSingleKeyEffort(layoutModel: LayoutModel, charMap: string[][], freqs: Record<string, number>): number {
    const efforts = getSingleKeyEffort(layoutModel, charMap, freqs);
    let totalEffort = 0;
    Object.entries(efforts).forEach(([char, effort]) => {
        totalEffort += effort * freqs[char.toUpperCase()];
    });
    return Math.round(totalEffort);
}

export function sumKeyFrequenciesByEffort(layoutModel: LayoutModel, charMap: string[][], freqs: Record<string, number>): Record<string, number> {
    const efforts = getSingleKeyEffort(layoutModel, charMap, freqs);
    const result: Record<string, number> = {};
    Object.entries(efforts).forEach(([char, effort]) => {
        result[effort] = (result[effort] || 0) + freqs[char.toUpperCase()];
    });
    for (const effort in result) {
        result[effort] = Math.round(result[effort]);
    }
    return result;
}

export function offHomeRowFrequency(layoutModel: LayoutModel, charMap: string[][], freqs: Record<string, number>): number {
    const efforts = getSingleKeyEffort(layoutModel, charMap, freqs);
    let result = 0;
    for (const char in efforts) {
        if (efforts[char] > SKE_HOME) {
            result += freqs[char.toUpperCase()];
        }
    }
    return Math.round(result);
}

export function getSingleKeyEffort(layoutModel: LayoutModel, charMap: string[][], freqs: Record<string, number>): Record<string, number> {
    const result: Record<string, number> = {};
    charMap.forEach((charMapRow, row) => {
        charMapRow.forEach((char, col) => {
            if (char && freqs[char.toUpperCase()]) {
                // effort should be non-null for any key that we have a frequency for. 999 should help us find the bug, if not.
                result[char] = layoutModel.singleKeyEffort[row][col] ?? 999;
            }
        })
    })
    return result;
}

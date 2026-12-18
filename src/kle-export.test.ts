import {deserialize, serialize} from '@kcf-hub/kle-serial';
import {describe, expect, it} from 'vitest';
import {LayoutType} from './base-model.ts';
import {ansiIBMLayoutModel, createAN65} from './layout/ansiLayoutModel.ts';
import {ergoboardCentralLayoutModel} from './layout/ergoboardCentralLayoutModel.ts';
import {ergoboardVerticalEnterLayoutModel} from './layout/ergoboardNarrowLayoutModels.ts';
import {fillMapping, getKeyPositions} from './layout/layout-functions.ts';
import {buildKle, kleJson} from './kle-export.ts';
import {qwertyMapping} from './mapping/baseMappings.ts';
import {colemakMapping} from './mapping/colemakMappings.ts';
import {quipperThumbyMapping} from './mapping/mappings.ts';

describe('KLE export', () => {
    it('exports every key the layout draws', () => {
        const keyboard = buildKle(ergoboardCentralLayoutModel, colemakMapping, {})!;
        const positions = getKeyPositions(
            ergoboardCentralLayoutModel, false, fillMapping(ergoboardCentralLayoutModel, colemakMapping)!
        );

        expect(keyboard.keys.length).toBe(positions.length);
        expect(keyboard.keys.map((key) => key.labels[4])).toEqual(positions.map((p) => p.label));
        expect(keyboard.meta.name).toBe('Ergoboard with Central Arrows — Colemak');
    });

    it('starts the board at the origin', () => {
        const keyboard = buildKle(ergoboardCentralLayoutModel, colemakMapping, {})!;

        expect(Math.min(...keyboard.keys.map((key) => key.x))).toBe(0);
        expect(Math.min(...keyboard.keys.map((key) => key.y))).toBe(0);
    });

    it('carries the height of a key spanning two rows', () => {
        const keyboard = buildKle(ergoboardVerticalEnterLayoutModel, qwertyMapping, {})!;

        const tall = keyboard.keys.filter((key) => key.height !== 1);
        expect(tall.map((key) => [key.labels[4], key.height])).toEqual([['⏎', 2]]);
    });

    /*
        w2/h2 describe the notch of an L-shaped key. Their serialized defaults are the key's own
        width and height, so getting them wrong writes two properties onto every single key.
     */
    it('leaves the secondary rectangle out of the file', () => {
        const json = kleJson(ergoboardCentralLayoutModel, colemakMapping, {})!;

        expect(json).not.toContain('"w2"');
        expect(json).not.toContain('"h2"');
    });

    it('survives a round trip through the KLE format', () => {
        const keyboard = buildKle(ergoboardCentralLayoutModel, colemakMapping, {})!;

        const restored = deserialize(serialize(keyboard));

        expect(restored.keys.map((key) => [key.x, key.y, key.width, key.height, key.color]))
            .toEqual(keyboard.keys.map((key) => [key.x, key.y, key.width, key.height, key.color]));
        expect(restored.keys.map((key) => key.labels.find((label) => label)))
            .toEqual(keyboard.keys.map((key) => key.labels[4] || undefined));
    });

    it('puts the function row on top and the board below it', () => {
        const plain = buildKle(ansiIBMLayoutModel, qwertyMapping, {type: LayoutType.ANSI})!;
        const keyboard = buildKle(ansiIBMLayoutModel, qwertyMapping, {type: LayoutType.ANSI, ansiFunctionRow: true})!;

        const functionKeys = keyboard.keys.slice(0, 13);
        expect(functionKeys.map((key) => key.labels[4])).toEqual(
            ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12']
        );
        expect(functionKeys.every((key) => key.y === 0)).toBe(true);
        const board = keyboard.keys.slice(13);
        expect(board.map((key) => key.y)).toEqual(plain.keys.map((key) => key.y + 1.5));
        expect(Math.min(...keyboard.keys.map((key) => key.x))).toBe(0);
    });

    it('moves Esc into the function row and puts `~ in its place', () => {
        const keyboard = buildKle(ansiIBMLayoutModel, qwertyMapping, {type: LayoutType.ANSI, ansiFunctionRow: true})!;

        const numberRow = keyboard.keys.filter((key) => key.y === 1.5);
        expect(numberRow[0].labels[4]).toBe('`~');
        expect(keyboard.keys.filter((key) => key.labels[4] === 'Esc')).toHaveLength(1);
    });

    it('puts the knob of a 16u board in as a blank key at the right end of the function row', () => {
        const model = createAN65(ansiIBMLayoutModel);
        const keyboard = buildKle(model, qwertyMapping, {type: LayoutType.ANSI, ansiFunctionRow: true})!;

        const functionKeys = keyboard.keys.filter((key) => key.y === 0);
        expect(functionKeys).toHaveLength(14);
        const knob = functionKeys[13];
        expect(knob.labels[4]).toBe('');
        expect([knob.width, knob.height]).toEqual([1, 1]);
        const right = (keys: typeof keyboard.keys) => Math.max(...keys.map((key) => key.x + key.width));
        expect(right([knob])).toBeCloseTo(right(keyboard.keys.filter((key) => key.y === 1.5)));
    });

    it('ignores the function row option outside the ANSI family', () => {
        const keyboard = buildKle(ergoboardCentralLayoutModel, colemakMapping, {ansiFunctionRow: true})!;

        expect(keyboard.keys.some((key) => key.labels[4] === 'F1')).toBe(false);
    });

    it('has nothing to offer for a mapping the layout cannot hold', () => {
        expect(buildKle(ansiIBMLayoutModel, quipperThumbyMapping, {})).toBeNull();
        expect(kleJson(ansiIBMLayoutModel, quipperThumbyMapping, {})).toBeNull();
    });
});

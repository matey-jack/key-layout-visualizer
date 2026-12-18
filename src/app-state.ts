import {computed, effect, type Signal, signal} from "@preact/signals";
import posthog from 'posthog-js';
import {
    AnsiVariant,
    type AppState,
    ErgoboardLowshiftVariant,
    ErgoboardVariant,
    ErgoplankArrows,
    HarmonicVariant,
    isSplit,
    type LayoutOptions,
    PlankVariant,
    type ResolvedKeyLevels,
    ThumbsUpVariant,
} from "./app-model.ts";
import {type FlexMapping, Hand, KeymapTypeId, type LayoutModel, LayoutType, VisualizationType} from "./base-model.ts";
import {getBigramMovements} from "./bigrams.ts";
import {
    diffToBase,
    fillMapping,
    findMatchingKeymapType,
    getKeyPositions,
    hasMatchingMapping,
} from "./layout/layout-functions.ts";
import {getLayoutModel} from "./layout-selection.ts";
import {enumValues} from "./library/enum.ts";
import {qwertyMapping} from "./mapping/baseMappings.ts";
import {hasNumberRow} from "./mapping/key-level-functions.ts";
import {
    colloquialiseCharMap,
    hasColloquialLevel,
    hasStandardLevel,
    shiftPairingFor,
} from "./mapping/key-levels.ts";
import {characterKeyCount} from "./mapping/mapping-functions.ts";
import {allMappings} from "./mapping/mappings.ts";
import {
    assignNavKeys,
    type NavReplacement,
    navReplacementsOnOffer,
    placeNavKeys,
    toggleNavKey,
} from "./mapping/nav-keys.ts";
import {numberlessCharMap} from "./mapping/numberless-key-levels.ts";


function modifyWide(mapping: FlexMapping, opts: LayoutOptions): boolean {
    switch (opts.ansiVariant) {
        case AnsiVariant.XHKB:
            // This variant always uses wide mode, because it was designed for it.
            return true;
    }
    // No change to the flag when the FlexMapping has at least one keymap type that works both ways.
    if (mapping.mappings[KeymapTypeId.Ansi32] || mapping.mappings[KeymapTypeId.Ansi30] || mapping.mappings[KeymapTypeId.Ansi]) {
        return opts.ansiWide;
    }
    // In other cases, force wide mode when the keymap needs it.
    if (mapping.mappings[KeymapTypeId.AnsiWide] || mapping.mappings[KeymapTypeId.Thumb30] || mapping.mappings[KeymapTypeId.Thumb32]) {
        return true;
    }
    return opts.ansiWide;
}

function modifySplit(opts: LayoutOptions) {
    if (opts.ansiVariant === AnsiVariant.HHKB) {
        return false;
    }
    return opts.ansiSplit;
}

/**
 * This function sets the keyboard layout model and options.
 * It also changes the FlexMapping, if the current one does not fit on the new layout.
 * (This is why we need a setter function and don't expose the raw signal in the app state!)
 *
 * Note that settings for layout variants and subvariants and options are kept even when the layout type is
 * currently not selected. When coming back to a layout type, we could have a mapping active which doesn't support
 * this previously selected subtype (variant). In this case, the variant is changed to one that supports it.
 * (If none exists, we change the mapping as described above.)
 *
 * When changing explicitly to a variant or subvariant this does not apply, in this case the mapping is the only thing
 * that can be changed to achieve a fit.
 */
function setLayout(
    layoutOptions: Partial<LayoutOptions>,
    layoutOptionsState: Signal<LayoutOptions>,
    mapping: Signal<FlexMapping>,
) {
    const opts = {...layoutOptionsState.value, ...layoutOptions};
    // Wide and split are not available for all ANSI variants, so adapt them to the current variant.
    let newLayoutOptions = (opts.type === LayoutType.ANSI)
        ? {
            ...opts,
            ansiWide: modifyWide(mapping.value, opts),
            ansiSplit: modifySplit(opts),
        }
        : opts;
    let newLayoutModel = getLayoutModel(newLayoutOptions);
    if (!hasMatchingMapping(newLayoutModel, mapping.value)) {
        const fallbackSubvariants = getFallbackLayouts(newLayoutOptions);
        const explicitOptions = { ...layoutOptions };
        if ("ergoboardLowshiftVariant" in layoutOptions) {
            explicitOptions.plankVariant = PlankVariant.ERGOBOARD_LOW_SHIFT;
        }
        if ("ergoboardVariant" in layoutOptions) {
            explicitOptions.plankVariant = PlankVariant.ERGOBOARD_LEGACY;
        }
        const filteredFallbackSubvariants = fallbackSubvariants.filter(mods => {
            for (const key of Object.keys(explicitOptions) as (keyof LayoutOptions)[]) {
                if (key in mods && mods[key] !== explicitOptions[key]) {
                    return false;
                }
            }
            return true;
        });
        const matchingOpts = findMatchingLayout(mapping.value, newLayoutOptions, filteredFallbackSubvariants);
        if (matchingOpts) {
            newLayoutOptions = matchingOpts;
            newLayoutModel = getLayoutModel(newLayoutOptions);
        }
    }
    if (!hasMatchingMapping(newLayoutModel, mapping.value)) {
        // We go through a fallback chain to find a matching mapping that is not too far from the previous one.
        const seen = new Set<string>();
        let candidate = mapping.value.fallback;
        while (candidate && !seen.has(candidate.name) && !hasMatchingMapping(newLayoutModel, candidate)) {
            seen.add(candidate.name);
            candidate = candidate.fallback;
        }
        if (candidate && hasMatchingMapping(newLayoutModel, candidate)) {
            mapping.value = candidate;
        } else if (hasMatchingMapping(newLayoutModel, qwertyMapping)) {
            mapping.value = qwertyMapping;
        } else {
            // Search all mappings for the first one that matches
            const match = allMappings.find(m => hasMatchingMapping(newLayoutModel, m));
            if (match) {
                mapping.value = match;
            }
        }
    }
    layoutOptionsState.value = newLayoutOptions;
}

function findMatchingLayout(
    newMapping: FlexMapping, opts: LayoutOptions, fallbackLayouts: Partial<LayoutOptions>[]
): LayoutOptions | undefined {
    for (const mods of fallbackLayouts) {
        const newOpts = {...opts, ...mods};
        // console.log(`trying ${JSON.stringify(mods)}`)
        const model = getLayoutModel(newOpts);
        if (hasMatchingMapping(model, newMapping)) {
            return newOpts;
        }
    }
}

const allErgoboardVariants = enumValues<ErgoboardVariant>(ErgoboardVariant).map(
    (val) => ({plankVariant: PlankVariant.ERGOBOARD_LEGACY, ergoboardVariant: val})
);

const allErgoboardLowShiftVariants = enumValues<ErgoboardLowshiftVariant>(ErgoboardLowshiftVariant).map(
    (val) => ({plankVariant: PlankVariant.ERGOBOARD_LOW_SHIFT, ergoboardLowshiftVariant: val})
);

function getFallbackLayouts(opts: LayoutOptions): Partial<LayoutOptions>[] {
    const fallbackLayouts: Partial<LayoutOptions>[] = [];
    switch (opts.type) {
        case LayoutType.Harmonic:
            fallbackLayouts.push(...enumValues<HarmonicVariant>(HarmonicVariant).map(
                (val) => ({harmonicVariant: val})
            ));
            break;
        case LayoutType.Ergoplank:
            switch (opts.plankVariant) {
                case PlankVariant.ERGOBOARD_LOW_SHIFT:
                    fallbackLayouts.push(...allErgoboardLowShiftVariants);
                    break;
                case PlankVariant.ERGOBOARD_LEGACY:
                    fallbackLayouts.push(...allErgoboardVariants);
                    break;
            }
            // This relies on Ergoslat and Ergoplank subvariants all supporting the same set of mappings,
            // so the fallback is to the sub-variant that was last selected.
            // Similarly, for Ergoboard MidShift and LowShift, we first try the variant last selected.
            fallbackLayouts.push(...enumValues<PlankVariant>(PlankVariant).map(
                (val) => ({plankVariant: val})
            ));
            // And then try all the subvariants. (This duplicates entries from above,
            // but it's a fair price for not having to complicate the code even more.)
            fallbackLayouts.push(...allErgoboardLowShiftVariants);
            fallbackLayouts.push(...allErgoboardVariants);
            break;
    }
    return fallbackLayouts;
}

/**
 * This function sets the FlexMapping and changes the layout model if the current one doesn't support the new mapping.
 * We try to change the layout as little as possible: first try to switch options (such as ANSI wide) only,
 * then try another layout variant, only as fallback use an entirely different layout type.
 * (This is why we need a setter function and don't expose the raw signal in the app state!)
 */
export function setMapping(newMapping: FlexMapping, layoutOptionsState: Signal<LayoutOptions>, layoutModel: LayoutModel, mappingState: Signal<FlexMapping>) {
    if (hasMatchingMapping(layoutModel, newMapping)) {
        mappingState.value = newMapping;
        return;
    }
    /*
    Tweaking the layout option to find a layout model that can serve the selected mapping has two steps:
     - if the new mapping needs a thumb key, and we are on ANSI, then switch on the 'wide' flag. (And switch off HHKB.)
     - in all other cases, we probably have a mapping that needs a specific layout; thus we do a general search.
     */
    if (layoutOptionsState.value.type === LayoutType.ANSI) {
        if (newMapping.mappings[KeymapTypeId.Thumb30] || newMapping.mappings[KeymapTypeId.Thumb32]) {
            if (layoutOptionsState.value.ansiVariant === AnsiVariant.HHKB) {
                layoutOptionsState.value = {...layoutOptionsState.value, ansiVariant: AnsiVariant.IBM};
            }
            layoutOptionsState.value = {...layoutOptionsState.value, ansiWide: true};
            mappingState.value = newMapping;
            return;
        }
    }
    /*
        For layout types other than ANSI we systematically widen the options by first searching for alternatives
        inside the same group.
     */
    // console.log(`current Layout: ${JSON.stringify(layoutOptionsState.value)}`)
    // console.log(`switching Mapping to: ${newMapping.name}`)
    const fallbackLayouts = getFallbackLayouts(layoutOptionsState.value);
    // Final fallbacks: all layouts that have some mappings exclusive to them.
    fallbackLayouts.push(...[
        {type: LayoutType.ANSI, ansiVariant: AnsiVariant.IBM},
        {type: LayoutType.ANSI, ansiVariant: AnsiVariant.IBM, ansiWide: true},
        {type: LayoutType.Ergosplit},
        {type: LayoutType.Ergoplank, plankVariant: PlankVariant.ERGOPLANK},
        {type: LayoutType.Ergoplank, plankVariant: PlankVariant.ERGOBOARD_LEGACY, ergoboardVariant: ErgoboardVariant.COMFY_WIDE},
        {type: LayoutType.Harmonic, harmonicVariant: HarmonicVariant.H13_Wide},
        {type: LayoutType.Harmonic, harmonicVariant: HarmonicVariant.H14_Traditional},
    ]);
    const newOpts = findMatchingLayout(newMapping, layoutOptionsState.value, fallbackLayouts);
    if (newOpts) {
        mappingState.value = newMapping;
        layoutOptionsState.value = newOpts;
    }
}

// We need to do careful conversion to preserve the null value (and other invalid values),
// so that we can later apply the situation-dependent default.
function s2b(value: string | null): boolean | null {
    if (value === "0") return false;
    if (value === "1") return true;
    return null;
}

function s2i(value: string | null): number | null {
    if (!value) return null;
    const i = Number(value);
    if (!Number.isFinite(i)) return null;
    return i;
}

function getMappingByName(name: string | null): FlexMapping {
    if (name) {
        const found = allMappings.find(
            (m) => m.name === name || m.techName === name
        );
        if (found) return found;
    }
    return qwertyMapping;
}

// Some of the state could be local the Layout or Mapping areas, but unless this global thing gets too big,
function updateUrlParams(
    layout: LayoutOptions, mapping: Signal<FlexMapping>, vizType: Signal<VisualizationType>,
    navSide: Signal<Hand>, shiftColloquial: Signal<boolean>
) {
    const params = new URLSearchParams();
    params.set("layout", layout.type.toString());
    params.set("midShift", layout.midShift ? "1" : "0");
    params.set("mapping", mapping.value.techName || mapping.value.name);
    params.set("viz", vizType.value.toString());
    params.set("nav", navSide.value.toString());
    params.set("colloquial", shiftColloquial.value ? "1" : "0");
    let subLayout = "";

    switch (layout.type) {
        case LayoutType.ANSI:
            params.set("split", layout.ansiSplit ? "1" : "0");
            params.set("wide", layout.ansiWide ? "1" : "0");
            params.set("frow", layout.ansiFunctionRow ? "1" : "0");
            params.set("ansi", layout.ansiVariant.toString());
            params.set("thumbsUp", layout.thumbsUpVariant.toString());
            subLayout = AnsiVariant[layout.ansiVariant] + (layout.ansiWide ? "+wide" : "") + (layout.ansiSplit ? "+split" : "") + (layout.ansiFunctionRow ? "+frow" : "") + (layout.ansiVariant === AnsiVariant.XHKB ? "+" + ThumbsUpVariant[layout.thumbsUpVariant] : "");
            break;
        case LayoutType.Harmonic:
            params.set("harmonic", layout.harmonicVariant.toString());
            params.set("harmonicHexagons", layout.harmonicHexagons ? "1" : "0");
            subLayout = HarmonicVariant[layout.harmonicVariant] + (layout.harmonicHexagons ? "+hexagons" : "");
            break;
        case LayoutType.Ergoplank:
            params.set("plank", layout.plankVariant.toString());
            params.set("epArrows", layout.epArrows.toString());
            params.set("epRightRet", layout.epRightReturn ? "1" : "0");
            params.set("esNumberless", layout.esNumberless ? "1" : "0");
            params.set("esSmallerThumbs", layout.esSmallerThumbs ? "1" : "0");
            params.set("ebLsVariant", layout.ergoboardLowshiftVariant.toString());
            params.set("ebMsVariant", layout.ergoboardVariant.toString());
            subLayout = PlankVariant[layout.plankVariant] + (layout.epArrows === ErgoplankArrows.Inline ? "+inline-arrows" : layout.epArrows === ErgoplankArrows.Center ? "+center-arrows" : "") + (layout.epRightReturn ? "+epRightReturn" : "") + (layout.esNumberless ? "+esNumberless" : "") + (layout.esSmallerThumbs ? "+esSmallerThumbs" : "");
            break;
        case LayoutType.Ergosplit:
            params.set("soThumbShift", layout.soThumbShift ? "1" : "0");
            break;
    }
    posthog.register({
        viz: VisualizationType[vizType.value],
        layout: LayoutType[layout.type],
        subLayout,
        mapping: mapping.value.name,
    });

    params.set("angle", layout.angleMod ? "1" : "0");
    window.history.pushState(null, "", "#" + params.toString());
}

/*
    The board as the keyboard draws it, before the nav keys go on: the two rearrangements that
    change which characters are where. (LayoutArea's renderKeyboard takes the same two steps, after
    the ones that only move keys about - hexagon alignment and the flipped Return.)
 */
function rearrangedCharMap(
    model: LayoutModel, mapping: FlexMapping, colloquial: boolean
): string[][] {
    const charMap = numberlessCharMap(fillMapping(model, mapping)!, model);
    return colloquial
        ? colloquialiseCharMap(charMap, model, findMatchingKeymapType(model, mapping)!.typeId)
        : charMap;
}

// let's just have one.
/**
 * Applies the key level rules of mapping/key-levels.ts to one board and key map.
 * `colloquialWanted` is the switch as the user left it, which selects a colloquial level only
 * where the key map has one - and where the standard pairing cannot serve the board, the
 * colloquial one is on whatever the switch says. `navWanted` is the spare-key selection, which
 * the board can only partly serve in the same way.
 */
function resolveKeyLevels(
    model: LayoutModel, mapping: FlexMapping, colloquialWanted: boolean,
    navWanted: NavReplacement[]
): ResolvedKeyLevels {
    const charMap = fillMapping(model, mapping)!;
    const keymapType = findMatchingKeymapType(model, mapping)!.typeId;
    const numberRow = hasNumberRow(model);
    const hasColloquial = hasColloquialLevel(charMap, numberRow);
    const hasStandard = hasStandardLevel(charMap, numberRow);
    const colloquial = hasColloquial && (colloquialWanted || !hasStandard);
    // The spare keys are read off the board as it is drawn, because only the colloquial
    // rearrangement puts `(` and `)` within reach of a nav key.
    const rearranged = rearrangedCharMap(model, mapping, colloquial);
    const {placed} = assignNavKeys(rearranged, numberRow, navWanted);
    return {
        keymapType,
        hasNumberRow: numberRow,
        // Off the board with the nav keys on it, so that the count of redundant keys shrinks as
        // they are spent.
        characterKeys: characterKeyCount(placeNavKeys(rearranged, numberRow, navWanted)),
        hasColloquialLevel: hasColloquial,
        hasStandardLevel: hasStandard,
        colloquial,
        pairing: shiftPairingFor(charMap, numberRow, colloquial),
        navReplacementsOnOffer: navReplacementsOnOffer(rearranged, numberRow),
        navReplacements: placed,
    };
}

export function createAppState(): AppState {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const ansiVariant = s2i(params.get("ansi")) ?? AnsiVariant.IBM;
    const epArrows = s2i(params.get("epArrows")) ?? (s2b(params.get("bottomArrows") ?? params.get("ep60arrows")) ? ErgoplankArrows.Inline : ErgoplankArrows.None);
    // important to use ?? because (the falsy) 0 is a proper value that should not trigger the default.
    const layoutOptionsState: Signal<LayoutOptions> = signal<LayoutOptions>({
        type: s2i(params.get("layout")) ?? LayoutType.ANSI,
        midShift: s2b(params.get("midShift")) ?? false,
        soThumbShift: s2b(params.get("soThumbShift")) ?? false,
        ansiVariant,
        ansiSplit: s2b(params.get("split")) ?? false,
        ansiWide: s2b(params.get("wide")) ?? false,
        ansiFunctionRow: s2b(params.get("frow")) ?? false,
        thumbsUpVariant: s2i(params.get("thumbsUp"))
            // 'thumbsUp16' is the older, boolean version of this parameter.
            ?? (s2b(params.get("thumbsUp16")) ? ThumbsUpVariant.TU16 : null)
            ?? (ansiVariant === AnsiVariant.XHKB && epArrows !== ErgoplankArrows.None ? ThumbsUpVariant.TU16 : ThumbsUpVariant.TU15),
        angleMod: s2b(params.get("angle")) ?? false,
        harmonicVariant: s2i(params.get("harmonic")) ?? HarmonicVariant.H13_Wide,
        harmonicHexagons: s2b(params.get("harmonicHexagons")) ?? false,
        plankVariant: s2i(params.get("plank")) ?? PlankVariant.ERGOPLANK,
        epArrows,
        epRightReturn: s2b(params.get("epRightRet")) ?? false,
        esNumberless: s2b(params.get("esNumberless")) ?? false,
        esSmallerThumbs: s2b(params.get("esSmallerThumbs")) ?? true,
        ergoboardLowshiftVariant: s2i(params.get("ebLsVariant") ?? params.get("eb65ls")) ?? ErgoboardLowshiftVariant.LESS_GAPS,
        ergoboardVariant: s2i(params.get("ebMsVariant") ?? params.get("eb65ms")) ?? ErgoboardVariant.COMFY_WIDE,
        flipRetRub: false,
    });
    const mappingState = signal(getMappingByName(params.get("mapping")));
    /*
        The layout and the key map come from the URL independently, so they can name a pair that
        does not fit – a 32-key map on a board that has no 32-key frame mapping, say. Reconciling
        once here does what the user's first click would have done, and it is what lets everything
        downstream rely on the board and the key map matching.
     */
    setLayout({}, layoutOptionsState, mappingState);

    const layoutModel = computed(() => getLayoutModel(layoutOptionsState.value))
    // Initialize the previous layout model and mapping with the current ones to avoid null handling.
    const previousLayoutModelState = signal(layoutModel.value);
    const previousMappingState = signal(mappingState.value);
    const vizType = signal(s2i(params.get("viz")) ?? VisualizationType.LayoutPlain)
    // Default: navigation on the left hand, which puts the AltGr characters on the right one –
    // the mnemonic variant of docs/key-levels.md.
    const navSide = signal<Hand>(s2i(params.get("nav")) ?? Hand.Left)
    const shiftColloquial = signal<boolean>(params.get("colloquial") === "1")
    // Deliberately not in the URL: this one is a thing to try out on the board in front of you,
    // not part of the keyboard a link describes.
    const navReplacements = signal<NavReplacement[]>([])

    /*
        The rendered board is hexagon-aligned and may have Return and Rubout flipped - but neither
        touches the character set the pairing rules read, so the plain board can speak for it. The
        rules that read which keys a board has to spare do need the rearranged one, which
        rearrangedCharMap builds the same way the keyboard does.
     */
    const showsLevels = computed(() => vizType.value === VisualizationType.MappingShiftLevels);
    const resolvedKeyLevels = computed(() => resolveKeyLevels(
        layoutModel.value, mappingState.value,
        showsLevels.value && shiftColloquial.value,
        showsLevels.value ? navReplacements.value : []));

    const mappingDiff = computed(() =>
        diffToBase(layoutModel.value, mappingState.value)
    )
    const bigramMovements = computed(() => {
        const charMap = fillMapping(layoutModel.value, mappingState.value);
        return getBigramMovements(
            getKeyPositions(layoutModel.value, isSplit(layoutOptionsState.value), charMap!),
            `get bigrams for visualization of ${mappingState.value.name} on ${layoutModel.value.name}`);
    });
    effect(() => updateUrlParams(layoutOptionsState.value, mappingState, vizType, navSide, shiftColloquial));
    return {
        layout: computed(() => layoutOptionsState.value),
        setLayout: (layoutOptions: Partial<LayoutOptions>) => {
            previousLayoutModelState.value = layoutModel.value;
            previousMappingState.value = mappingState.value;
            setLayout(layoutOptions, layoutOptionsState, mappingState);
        },
        layoutModel,
        prevLayoutModel: computed(() => previousLayoutModelState.value),
        mapping: computed(() => mappingState.value),
        setMapping: (m: FlexMapping) => {
            previousLayoutModelState.value = layoutModel.value;
            previousMappingState.value = mappingState.value;
            setMapping(m, layoutOptionsState, layoutModel.value, mappingState);
        },
        prevMapping: computed(() => previousMappingState.value),
        vizType,
        navSide,
        shiftColloquial,
        toggleNavReplacement: (replacement: NavReplacement) => {
            navReplacements.value = toggleNavKey(
                rearrangedCharMap(
                    layoutModel.value, mappingState.value,
                    resolvedKeyLevels.value.colloquial),
                hasNumberRow(layoutModel.value), navReplacements.value, replacement);
        },
        resolvedKeyLevels,
        mappingDiff,
        bigramMovements
    };
}

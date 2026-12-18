// Base types to be used in the entire app.
// This file should not have any imports from the app.

// --- Keymap Type System ---

/*
 * There are two generic keymap types: ansi30 and thumb30 which map just the central 30 keys: 26 letters and 4 punctuation charaters.
 *
 * And then there are some keyboard layout specific key maps which allow to remap all character keys and some other keys as well.
 */
export enum KeymapTypeId {
    /** Ansi30 keymap
     This is 3 rows of 10 characters – just the keys that most published key mappings are remapping.
     It leaves some great improvements untapped, but transfers more easily between different keyboard layouts.
     (Which is an ironic prevision of fate, since ortho keyboards only became really popular after many
     of the classical layouts were invented...)
     This mapping should include 26 letters plus the punctuation characters `;,./`.
     */
    Ansi30 = "ansi30",
    /* ^^^
        The fact that traditional keyboard mappings just swap things around those thirty positions is also some legacy
        not based on science. On the ANSI/Qwerty layout keys `'` and to less extend even `[` are easier to reach than `B`
        and just as easy as J and V, but still traditional mappings don't use them.
        Also, character-wise, the hyphen is used in English as much or more as semi-colon and slash (depending on personal
        style maybe). In any case, the hyphen has more reason to be part of the "core keys" than [] and \.
     */

    /**
     * Variant for (European and other) Latin-based alphabets, which has space for:
     *  - 26 neo-Latin letters
     *  - plus 3 language-specific letters (äöü or àçé or æ œ ø)
     *  - plus 3 punctuation characters (,.-).
     * Note that the letters can vary by language, but the punctuation can't, since the remaining punctuation characters
     * are in the frame layout.
     * The punctuation character set is based on the colloquialised English set from docs/key-levels.md.
     * This means that (barring hard-coded exceptions in key-levels.ts) all languages have the same set of punctuation
     * characters.
     */
    Ansi32 = "ansi32",

    /** Thumb30 keymap
     Keys per row: 10, 10, 9 plus one thumb key.
     Includes 26 letters plus the punctuation characters `;,.-`.
     Other punctuation is placed by the Layout-specific mapping.
     For rationale see docs/thumb30-mapping-format.md
     */
    Thumb30 = "thumb30",

    // Mixes Ansi32 and Thumb30 to standardize thumb key usage in larger alphabets.
    Thumb32 = "thumb32",

    // Layout-specific keymaps.
    // Only AnsiWide is special here, because it fills the same layout as ANSI, only that it's optimized for the wide
    // hand position. If a FlexMapping defines both, the "use wide key mapping" checkbox decides which is shown.
    Ansi = "ansi",
    AnsiWide = "ansiWide",
    SplitOrtho = "splitOrtho",
    Harmonic12 = "harmonic12",
    Harmonic13Wide = "harmonic13wide",
    Harmonic13MS = "harmonic13ms",
    Harmonic14T = "harmonic14t",
}

// The keymap types every layout model can take; each of the others belongs to one model family.
export const GENERIC_KEYMAP_TYPES: KeymapTypeId[] = [
    KeymapTypeId.Ansi30, KeymapTypeId.Ansi32, KeymapTypeId.Thumb30, KeymapTypeId.Thumb32,
];

export interface KeymapType {
    id: KeymapTypeId;
    // Number of mapping spots per row, used for validation.
    // A row with 0 mapping spots is fully defined by the frame mapping.
    // The FlexMappings entirely omit this row in their matrices.
    keysPerRow: number[];
    description?: string;
}

// Registry of all known keymap types
export const KEYMAP_TYPES: Record<KeymapTypeId, KeymapType> = {
    [KeymapTypeId.Ansi30]: {
        id: KeymapTypeId.Ansi30,
        keysPerRow: [0, 10, 10, 10, 0],
        description: "3×10 core letter keys"
    },
    [KeymapTypeId.Ansi32]: {
        id: KeymapTypeId.Ansi32,
        keysPerRow: [0, 11, 11, 10, 0],
        description: "Key arrangement like ANSI but without the two hard-to-reach keys above the Return key."
    },
    [KeymapTypeId.Thumb30]: {
        id: KeymapTypeId.Thumb30,
        keysPerRow: [0, 10, 10, 9, 1],
        description: "3×10 with thumb key replacing slash"
    },
    [KeymapTypeId.Thumb32]: {
        id: KeymapTypeId.Thumb32,
        keysPerRow: [0, 11, 10, 10, 1],
        description: "Mixes Ansi32 and Thumb30 to standardize thumb key usage in larger alphabets."
    },
    [KeymapTypeId.Ansi]: {
        id: KeymapTypeId.Ansi,
        keysPerRow: [2, 13, 11, 10, 0],
        description: "Full ANSI layout"
    },
    [KeymapTypeId.AnsiWide]: {
        id: KeymapTypeId.AnsiWide,
        keysPerRow: [2, 13, 11, 10, 2],
        description: "ANSI wide hand position"
    },
    [KeymapTypeId.SplitOrtho]: {
        id: KeymapTypeId.SplitOrtho,
        keysPerRow: [0, 11, 10, 10, 5],
        description: "Split ortholinear"
    },
    [KeymapTypeId.Harmonic12]: {
        id: KeymapTypeId.Harmonic12,
        keysPerRow: [1, 9, 12, 9, 2],
        description: "Harmonic 12 mini"
    },
    [KeymapTypeId.Harmonic13Wide]: {
        id: KeymapTypeId.Harmonic13Wide,
        keysPerRow: [2, 10, 13, 10, 2],
        description: "Harmonic 13 wide"
    },
    [KeymapTypeId.Harmonic13MS]: {
        id: KeymapTypeId.Harmonic13MS,
        keysPerRow: [0, 12, 10, 11, 2],
        description: "Harmonic 13 midshift"
    },
    [KeymapTypeId.Harmonic14T]: {
        id: KeymapTypeId.Harmonic14T,
        keysPerRow: [1, 13, 11, 10, 4],
        description: "Harmonic 14 traditional"
    },
};

// --- End Keymap Type System ---

export enum LayoutType {
    ANSI,      // irregular stagger
    Harmonic,  // regular 0.5 stagger
    Ergoplank, // regular 0.25 stagger
    Ergosplit,     // zero stagger
}

// Note this depends on enum order, this is why I put it right under the enum!
export const LayoutTypeNames = [
    "ANSI / TypeWriter",
    "Harmonic family",
    "Ergoplank / Katana",
    "Split Orthogonal",
];

export const LayoutTypeNotes =[
    "Irregular stagger.",
    "Symmetric 0.5u stagger.",
    "Symmetric 0.25u stagger.",
    "Optional column-stagger."
]

// Enum values need to be fixed as 0..4 because we have literal arrays indexed with this.
export enum KeyboardRows {
    Number = 0,
    Upper = 1,
    Home = 2,
    Lower = 3,
    Bottom = 4,
}

export enum VisualizationType {
    LayoutPlain,
    LayoutKeySize,
    LayoutKeyEffort,
    LayoutFingering,
    LayoutAngle,
    MappingDiff,
    MappingFrequeny,
    MappingBigrams,
    MappingShiftLevels,
    MappingTradeoff,
    SemiErgoExplorer,
}

export const isLayoutViz = (t: VisualizationType) =>
    [
        VisualizationType.LayoutPlain, VisualizationType.LayoutKeySize, VisualizationType.LayoutKeyEffort,
        VisualizationType.LayoutFingering, VisualizationType.LayoutAngle
    ].includes(t)

// --- Key labels ---
//
// A symbol is the glyph for a non-character key (it commands something: ⏎, ⇤, ☰);
// a character is a key that inserts exactly the character it shows (a, ;, €).
//
// Which symbol stands for which key, and why that one and not another: docs/key-symbols.md.
// Both constants below are the list to copy a glyph from when writing a frame mapping or a flex
// mapping, and the whitelist that layout-models.test.ts checks every mapping against.
// An alphabet's own letters need no list: any Unicode letter may go on a key.
// The non-ASCII ones currently mapped, to copy from: ä ö ü ß / å æ ø

// A symbol missing from here renders as an ordinary character key: no `keyboard-symbol` class,
// no command border and no edge colour. So every symbol in use has to be listed.
// This is a list and not a Unicode range, because characters to insert can be non-ASCII too.
export const keyboardSymbols = "↹⌦⎀⌫⇧⇩☰␣⏎¤⌥⇞⇟⇤⇥⇱⇲←↑↓→↞↠↟↡";

// Characters (not symbols) beyond ASCII and beyond an alphabet's own letters, worth a key of their own.
// ´ is the dead-key accent of the German and other European keyboards.
// Related characters that are already in ASCII: $ %
export const usefulNonAsciiCharacters = "€¢£¥µ×–¿¡§‰´°";

export interface FlexMapping {
    name: string;
    techName?: string;
    localMaximum?: boolean,
    fallback?: FlexMapping,
    description?: string;
    sourceUrl?: string;
    // this can only be 6 characters, because we add '-w' for the wide-mod and KLC allows 8 max.
    klcId?: string;
    sourceLinkTitle?: string;
    // used for showing the learning diff
    comparisonBase?: FlexMapping;
    mappings: Partial<Record<KeymapTypeId, string[]>>;
}

export enum Finger {
    LPinky = 0,
    LRing,
    LMiddle,
    LIndex,
    LThumb,
    RThumb,
    RIndex,
    RMiddle,
    RRing,
    RPinky,
}

export enum Hand {
    Left,
    Right,
}

export const hand = (finger: Finger) => Math.floor(finger / 5)

export const isThumb = (finger: Finger) =>
    finger === Finger.RThumb || finger === Finger.LThumb;

/*
    Key Movements are of three kinds:
        - entering, when prev===undefined;
        - exiting, when next===undefined;
        - moving, when both are defined.
 */
export interface KeyMovement {
    prev?: KeyPosition;
    next?: KeyPosition;
    // Invariant: at least one of prev or cur most be defined. If both are defined, their .label must be the same or equivalent.
    // (We'll add an equivalency function later. Until then, they must be the same.)
}

export interface KeyPosition {
    label: string;

    // Logical positions, that is, indices to the layout-arrays.
    row: number;
    col: number;

    // Graphical position on the screen, taking into account different key width and gaps.
    // Measured in fractional units of one square key.
    colPos: number;

    // Key cap width in fractional units.
    keyCapWidth: number;

    // Needed for a different purpose, but convenient to have in the same structure.
    finger: Finger;
    hasAltFinger: boolean;
}

// constants for common single-key effort scores
// I don't know why I want to be different from other people who define home keys as "effort 1",
// but I think a typically medium-easy to type key should be "1" and home keys some number lower than that.
export const SKE_HOME = 0.2;
export const SKE_LF_UP = 1;
export const SKE_NEIGHBOR = 1.5;
export const SKE_INCONV_NEIGHBOR = 2;
export const SKE_AWAY = 3;

export enum MappingChange {
    SamePosition,
    SameFinger,
    SameHand,
    SwapHands,
}

// A frame-mapping cell: a literal key label (string), a gap (null), a FlexMapping column in this
// same row (number), or an absolute [flexRow, col] reference to a letter from another row.
export type FrameMappingEntry = (string | number | null | [number, number]);
export type FrameMapping = FrameMappingEntry[][];
export type FrameMappings = Partial<Record<KeymapTypeId, FrameMapping>>;

export const harmonicStaggerOffsets = [1, 0.5, 0, -0.5];

export const KEY_COLOR = {
    BORING: "",
    EDGE: "edge-key",
    HIGHLIGHT: "highlighted-key",
}

export type KeyColor = (typeof KEY_COLOR)[keyof typeof KEY_COLOR];
export type KeyColorClassifier = (label: string, row: KeyboardRows, col: number) => KeyColor;

// Shared data model between the main app (with flex mapping support) and semi-ergo explorer.
// Used mainly by KeyboardSvg.
export interface RenderableLayoutModel {
    // 1 unit = width of the smallest key.
    // This defines symmetric indentation applied to both sides of the keyboard row.
    // For indentation on one side only, insert a gap ('null' in the keymap) instead.
    rowIndent: [number, number, number, number, number];

    // Different keyWidth and keyCap with is basically a different way to specify gaps.
    // It's different gaps than null entries in the keymap, because they are symmetric
    // and don't add a column in all the layout arrays.
    keyWidths: number[][];
    keyCapWidth?: (row: KeyboardRows, col: number) => (number | undefined);
    keyCapHeight?: (row: KeyboardRows, col: number) => number;

    keyColorClass?: KeyColorClassifier;

    // How many columns are to the left of the split line for each row?
    // (We could actually automatically derive this from the finger assignment...)
    splitColumns?: number[];

    // Column number counted from 0.
    leftHomeIndex: number;
    rightHomeIndex: number;
}

export interface LayoutModel extends RenderableLayoutModel {
    name: string;
    description: string;

    // Frame mappings for each supported keymap type, similar to FlexMapping structure.
    frameMappings: FrameMappings;

    // Optional per-layout cycles applied on top of the generic Shift-level colloquialisation,
    // to move the two redundant `(` and `)` keys to a symmetric position.
    // They may only name keys this model's frame mapping carries, plus the `(` and `)` the generic
    // step places - which a frame mapping too short of punctuation keys does not get. Naming a key
    // that is not there throws, since a model knows its own frame mapping. A keymap type with no
    // entry keeps the arrangement the generic step made for it.
    // See `colloquialiseCharMap` in mapping/key-levels.ts and docs/key-levels.md.
    colloquialCycles?: Partial<Record<KeymapTypeId, string[]>>;

    // With the function row shown, Esc moves up there and `~ takes its place. Where `~ was already on
    // the board, its old spot gets this label, or otherwise Delete or Insert (see layout/function-row.ts).
    backtickReplacement?: string;

    // cumulative values relative to home row
    staggerOffsets: number[];
    symmetricStagger: boolean;

    // Finger assignment and key effort arrays have the same shape (number of entries in each row)
    // as the LayoutMappings. 'null' value used for gaps between keys and keys which require
    // the hand off home position (such as the arrow cluster).
    mainFingerAssignment: (Finger | null)[][];

    singleKeyEffort: (number | null)[][];
}

// this is the format that we received as JSON array
export type BigramList = [string, number][];

export interface BigramMovement {
    a: KeyPosition;
    b: KeyPosition;
    type: BigramType;
    // original value is used for weighting.
    frequency: number;
    // frequency rank used for formatting bigram lines.
    rank: number;
    draw: boolean;
}

// Listed in order of priority.
// This means that for SameFinger, AltFinger, or OppositeLateral we don't care about the row.
// (All other cases are mutually exclusive anyway.)
/*
    Note that there are basically three groups of bigrams:
    - completely independent characters: OtherHand & InvolvesThumb
    - prevents fast typing: SameFinger, and following strict finger assignment also AltFinger and PianoAltFinger
    - And all the remaining categories are mostly about typing comfort:
      you can reach two far away letters with different fingers of the same hand relatively quickly,
      but the movement is awkward.
  We penalize the latter in the aggregate Bigram score, but for basic layout evaluation, only the hard SFBs count.
 */
export enum BigramType {
    OtherHand,
    InvolvesThumb,
    SameFinger,
    // AltFinger applies when both keys have the same main assigned finger, but one of the keys has an alt-fingering available.
    AltFinger,
    // Alternative fingering using middle and index finger (moving your hand like on a piano).
    PianoAltFinger,
    //
    PianoScissor,
    // Those aren't actually noticeable in my typing experience,
    // maybe because in wide layouts, there is only one rare key on the off-pinky column?!
    OppositeLateral,
    SameRow,
    NeighboringRow,
    // those are the awkward "scissor" bigrams.
    OppositeRow,
}

export const bigramEffort: Record<BigramType, number> = {
    [BigramType.OtherHand]: 0,
    [BigramType.InvolvesThumb]: 0,
    [BigramType.SameFinger]: 4,
    [BigramType.AltFinger]: 1,
    [BigramType.PianoAltFinger]: 1.5,
    [BigramType.PianoScissor]: 2.5,
    [BigramType.OppositeLateral]: 2,
    [BigramType.SameRow]: 0,
    [BigramType.NeighboringRow]: 0,
    [BigramType.OppositeRow]: 2,
}

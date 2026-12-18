import './KeyboardSvg.css';
import type {ComponentChildren, JSX} from "preact";
import {
    type BigramMovement,
    BigramType,
    Finger,
    isLayoutViz,
    KeyboardRows,
    type KeyMovement,
    type KeyPosition,
    type LayoutModel,
    MappingChange, type RenderableLayoutModel,
    VisualizationType,
} from "../base-model.ts";
import {singleCharacterFrequencies} from "../frequencies/english-single-character-frequencies.ts";
import {isCommandKey, isKeyboardSymbol, isKeyName} from "../mapping/mapping-functions.ts";
import {
    defaultKeyColor,
    getKeySizeClass,
    isHomeKey,
    keyCapHeight,
    lettersAndVIP,
} from "./layout-functions.ts";
import type {KeyLevels} from "../mapping/key-level-functions.ts";
import {formatDecimal} from '../library/math.ts';
import {functionKeyColor, functionRowOffset, knobMarker} from "./function-row.ts";

interface KeyboardSvgProps {
    vizType: VisualizationType;
    keyMovements: KeyMovement[];
    showFrame: boolean;
    // Total width (in key units) of the SVG grid; the keyboard is laid out and centered within it.
    totalWidth: number;
    hexagons?: boolean;
    // Whether the previous and the current board have a function row, which the frame grows upward to hold.
    functionRow?: {prev: boolean, next: boolean};
    children?: ComponentChildren;
}

// Our largest keyboards are 16u wide (Ergoboard), while all keyboards are 5u high.
// Adding 1u of wiggle room all around suggests a ratio of 7:17 for the SVG grid.
export const KeyboardSvg = ({vizType, keyMovements, showFrame, totalWidth, hexagons, functionRow, children}: KeyboardSvgProps) => {
    const clazz = vizType === VisualizationType.LayoutPlain || vizType === VisualizationType.LayoutAngle ? "viz-plain" : "";
    const keyboardPadding = 20;
    const nextDims = getRectDimensions(keyMovements.map((m) => m.next));
    const prevDims = getRectDimensions(keyMovements.map((m) => m.prev));
    // 5 rows: the gaps between rows shrink with hexagons, but the top/bottom margins (one
    // keyUnit total) stay the same, so a non-hex board keeps its original 5*keyUnit height.
    const rowPitch = hexagons ? hexRowPitch : keyUnit;
    const frameHeight = 4 * rowPitch + keyUnit + 2 * keyboardPadding;
    const prevTopExtra = functionRow?.prev ? functionRowOffset * keyUnit : 0;
    const nextTopExtra = functionRow?.next ? functionRowOffset * keyUnit : 0;
    const prevFrameX = prevDims.x - keyboardPadding;
    const prevFrameWidth = prevDims.width + 2 * keyboardPadding;
    const nextFrameX = nextDims.x - keyboardPadding;
    const nextFrameWidth = nextDims.width + 2 * keyboardPadding;
    const frameGroupStyle = {
        '--from-x': `${prevFrameX}px`,
        '--to-x': `${nextFrameX}px`,
        '--from-y': `${-keyboardPadding - prevTopExtra}px`,
        '--to-y': `${-keyboardPadding - nextTopExtra}px`,
        '--from-width': `${prevFrameWidth}px`,
        '--to-width': `${nextFrameWidth}px`,
        '--from-height': `${frameHeight + prevTopExtra}px`,
        '--to-height': `${frameHeight + nextTopExtra}px`,
        '--from-side-height': `${frameHeight + prevTopExtra - keycapCornerRadius / 2}px`,
        '--to-side-height': `${frameHeight + nextTopExtra - keycapCornerRadius / 2}px`,
        '--from-bottom-width': `${prevFrameWidth - keycapCornerRadius / 2}px`,
        '--to-bottom-width': `${nextFrameWidth - keycapCornerRadius / 2}px`,
        transform: `translate(var(--from-x), var(--from-y))`,
        transformOrigin: "0 0"
    };

    return <div>
        <svg viewBox={`0 ${-50 - nextTopExtra} ${totalWidth * keyUnit} ${600 + nextTopExtra}`}
             class={`keyboard-svg ${clazz}`}>
            <title>Keyboard Layout Diagram</title>
            <defs>
                {/* Shades a knob's cylinder side from its lit top right edge to its bottom left. */}
                <linearGradient id={knobSideShadeId} x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0.3" stop-color="black" stop-opacity="0"/>
                    <stop offset="1" stop-color="black" stop-opacity="0.5"/>
                </linearGradient>
            </defs>
            {showFrame && <g className="keyboard-frame-group animating" key={`${nextDims.x}-${nextDims.width}-${nextTopExtra}`} style={frameGroupStyle}>
                {isLayoutViz(vizType) && <>
                    {/* Left side of frame (isometric) */}
                    <rect
                        className="keyboard-frame keyboard-frame-side-left left-skew animating"
                        x={-isometric3dOffset}
                        y={keycapCornerRadius / 2}
                        width={isometric3dOffset}
                        height={frameHeight + nextTopExtra - keycapCornerRadius / 2}/>
                    {/* Bottom side of frame (isometric) */}
                    <rect
                        className="keyboard-frame keyboard-frame-side-bottom bottom-skew animating"
                        x={0}
                        y={frameHeight + nextTopExtra}
                        height={isometric3dOffset}/>
                </>}
                {/* Top face of frame (main) */}
                <rect class="keyboard-frame animating"
                    x={0}
                    y={0}
                    height={frameHeight + nextTopExtra}
                    rx={keycapCornerRadius}
                    ry={keycapCornerRadius}
                />
            </g>}
            {children}
        </svg>
    </div>;
}

function getRectDimensions(positions: (KeyPosition | undefined)[]): {x: number, width: number} {
    const colPositions = positions.map(p => p?.colPos).filter(x => typeof x === 'number') as number[];
    const widths = positions.map(p => p?.keyCapWidth).filter(x => typeof x === 'number') as number[];
    const minCol = Math.min(...colPositions);
    const maxRight = Math.max(...widths.map((w, i) => colPositions[i] + w));
    return {x: minCol * keyUnit, width: (maxRight - minCol) * keyUnit};
}

interface KeyProps {
    label: string,
    row: KeyboardRows,
    col: number, // Measured in key units from the left-hand side starting with 0. Can be fractional!
    width: number,
    height: number,
    backgroundClass: string,
    // There will be no ribbon element, when there is no ribbon class.
    ribbonClass?: string,
    frequencyCircleRadius?: number,
    showHomeMarker: boolean,
    prevRow: KeyboardRows,
    prevCol: number,
    prevWidth: number,
    vizType: VisualizationType,
    hexagons?: boolean,
    // A round knob instead of a keycap; only for unit-size, unlabeled positions.
    round?: boolean,
    layer?: 'base' | 'label',
    // Shift and AltGr level characters, shown by the key levels visualization.
    shiftLabel?: string,
    altGrLabel?: string,
}

const keyUnit = 100;
const keyPadding = 8;
const knobSideShadeId = "knob-side-shade";
// How far a character key's label sits from the left edge of the keycap.
const keyLabelInset = 20;
// The AltGr label is smaller and keeps only half that distance from its corner.
const altGrLabelInset = keyLabelInset / 2;
const keyRibbonPaddingH = 17;
const keyRibbonPaddingV = 1;
const isometric3dOffset = 8;
const keycapCornerRadius = 6;

// Vertical center-to-center row spacing for hexagonal keys. With the 0.5u Harmonic column
// stagger this turns the grid into a triangular lattice where every key is equidistant
// (= keyUnit) from all six neighbours: sqrt((keyUnit/2)^2 + hexRowPitch^2) === keyUnit.
const hexRowPitch = keyUnit * Math.sqrt(3) / 2;

// Pointy-top regular hexagon centerd at (cx, cy) with the given half-width (half the
// flat-to-flat distance). The points protrude vertically beyond the flats into the rows
// above and below. Only valid for unit-square keys (width === height === 1), which the
// caller guarantees; halfWidth carries the inter-key padding (= rectWidth/2).
function hexagonPoints(cx: number, cy: number, halfWidth: number): string {
    const w = halfWidth;
    const r = 2 * w / Math.sqrt(3); // circumradius (center to a point)
    const verts: [number, number][] = [
        [cx, cy - r], // top point
        [cx + w, cy - r / 2], // upper right
        [cx + w, cy + r / 2], // lower right
        [cx, cy + r], // bottom point
        [cx - w, cy + r / 2], // lower left
        [cx - w, cy - r / 2], // upper left
    ];
    return verts.map(([x, y]) => `${x},${y}`).join(' ');
}

// Vertical center of a key in the given row, matching the position computed in Key: the
// inter-row gaps compress for hexagons, but the half-key offset (keyUnit/2) does not.
function rowCenterY(row: number, hexagons?: boolean): number {
    return (hexagons ? hexRowPitch : keyUnit) * row + keyUnit / 2;
}

interface KnobProps {
    diameter: number;
    backgroundClass: string;
    isometric: boolean;
}

/*
    The isometric side of a knob is the cylinder its top face sweeps when moved by the same offset as
    a keycap's sides: the band between the two tangents in that direction, closed by the far half of
    the moved circle. The gradient across it is what makes it read as round rather than flat.
 */
function Knob({diameter, backgroundClass, isometric}: KnobProps) {
    const r = diameter / 2;
    const c = r;
    const t = r / Math.SQRT2;
    const d = isometric3dOffset;
    // Tangent points at the lower right and the upper left, perpendicular to the (-d, +d) offset.
    const side = `M ${c + t} ${c + t} L ${c + t - d} ${c + t + d} ` +
        `A ${r} ${r} 0 0 1 ${c - t - d} ${c - t + d} L ${c - t} ${c - t} ` +
        `A ${r} ${r} 0 0 1 ${c + t} ${c + t} Z`;
    return <>
        {isometric && <>
            <path className={"key-outline key-side-left " + backgroundClass} d={side}/>
            <path className="knob-side-shade" d={side} fill={`url(#${knobSideShadeId})`}/>
        </>}
        <circle className={"key-outline " + backgroundClass} cx={c} cy={c} r={r}/>
    </>;
}

export function Key(props: KeyProps) {
    const {row, col, prevRow, prevCol, width, prevWidth, label, height, backgroundClass, ribbonClass, frequencyCircleRadius, showHomeMarker, hexagons, round, layer = 'base', shiftLabel, altGrLabel} = props;
    const rowPitch = hexagons ? hexRowPitch : keyUnit;
    const x = col * keyUnit + keyPadding;
    const y = row * rowPitch + keyPadding;
    const fromX = prevCol * keyUnit + keyPadding;
    const fromY = prevRow * rowPitch + keyPadding;
    const rectWidth = keyUnit * width - 2 * keyPadding;
    const fromRectWidth = keyUnit * prevWidth - 2 * keyPadding;
    const keyHeight = keyUnit * height - 2 * keyPadding;

    const labelClass =
        isKeyboardSymbol(label) ? "keyboard-symbol"
            : isKeyName(label) ? "key-name"
                : "";

    const ribbonWidth = rectWidth - 2 * keyRibbonPaddingV;
    const fromRibbonWidth = fromRectWidth - 2 * keyRibbonPaddingV;

    const labelX = labelClass ? (rectWidth / 2) : keyLabelInset;
    const fromLabelX = labelClass ? (fromRectWidth / 2) : keyLabelInset;

    // Use CSS custom properties to set initial and final positions and widths
    const groupStyle = {
        '--from-x': `${fromX}px`,
        '--from-y': `${fromY}px`,
        '--to-x': `${x}px`,
        '--to-y': `${y}px`,
        '--from-width': `${fromRectWidth}px`,
        '--to-width': `${rectWidth}px`,
        '--from-bottom-width': `${fromRectWidth - keycapCornerRadius / 2}px`,
        '--to-bottom-width': `${rectWidth - keycapCornerRadius / 2}px`,
        '--from-ribbon-width': `${fromRibbonWidth}px`,
        '--to-ribbon-width': `${ribbonWidth}px`,
        '--from-label-x': `${fromLabelX}px`,
        '--to-label-x': `${labelX}px`,
        transform: `translate(var(--from-x), var(--from-y))`,
        transformOrigin: "0 0"
    };

    const labelTextClass = props.vizType === VisualizationType.SemiErgoExplorer && width > 1 ? " semi-ergo--key-size"
        : props.vizType === VisualizationType.MappingBigrams && /^[a-z]$/i.test(label) ? " bold"
        : "";

    const text = (labelClass) ?
        // center all the non-character key labels on the true key center
        <text x={0} y={keyHeight / 2} className={"key-label animating " + labelClass}>
            {label}
        </text>
        :
        // left align labels for character keys
        <text x={0} y={60} className={"key-label animating" + labelTextClass}>
            {label}
        </text>

    // The Shift character sits above the base one, the AltGr character in the bottom right
    // corner – the same three places an ISO keycap prints them.
    const shiftText = shiftLabel &&
        <text x={0} y={30} className="key-label key-label--shift animating">{shiftLabel}</text>

    const altGrText = altGrLabel &&
        <text x={rectWidth - altGrLabelInset} y={keyHeight - altGrLabelInset}
              className={"key-label--altgr" + (isKeyboardSymbol(altGrLabel) ? " key-label--altgr-symbol" : "")}
        >{altGrLabel}</text>

    const keyRibbon = ribbonClass &&
        <rect class={"key-ribbon animating " + ribbonClass}
              x={keyRibbonPaddingV}
              y={keyRibbonPaddingH}
              width={ribbonWidth}
              height={keyUnit * height - 2 * (keyPadding + keyRibbonPaddingH)}/>

    const frequencyCircle = frequencyCircleRadius &&
        <circle cx={70} cy={30} r={frequencyCircleRadius} className="frequency-circle"/>;

    const homeMarker = showHomeMarker &&
        <circle cx={keyUnit / 2} cy={keyUnit / 2} r={12} className="home-marker-circle"/>;

    return <g
        style={groupStyle}
        className={"key-group animating"}>
        {layer === 'base' && <>
            {round
                ? <Knob diameter={rectWidth} backgroundClass={backgroundClass} isometric={isLayoutViz(props.vizType)}/>
                : hexagons
                ? // Flat (non-isometric) regular hexagon; fixed at one unit, so it never resizes.
                // halfWidth = rectWidth/2 leaves the same inter-key gap as rectangular keys.
                <polygon
                    className={"key-outline " + backgroundClass}
                    points={hexagonPoints(rectWidth / 2, keyHeight / 2, rectWidth / 2)}/>
                : <>
                    {isLayoutViz(props.vizType) && <>
                        {/* Left side of keycap (isometric) */}
                        <rect
                            className={"key-outline key-side-left left-skew " + backgroundClass}
                            x={-isometric3dOffset}
                            y={keycapCornerRadius / 2}
                            width={isometric3dOffset}
                            height={keyHeight - keycapCornerRadius / 2}/>
                        {/* Bottom side of keycap (isometric) */}
                        <rect
                            className={"key-outline key-side-bottom bottom-skew animating " + backgroundClass}
                            x={0}
                            y={keyHeight}
                            height={isometric3dOffset}/>
                    </>}
                    {/* Top face of keycap (main) */}
                    <rect
                        className={"key-outline animating " + backgroundClass}
                        x={0}
                        y={0}
                        width={rectWidth}
                        height={keyHeight}
                        rx={keycapCornerRadius}
                        ry={keycapCornerRadius}/>
                </>}
            {keyRibbon || frequencyCircle || homeMarker}
        </>}
        {layer === 'label' && !round && <>{text}{shiftText}{altGrText}</>}
    </g>
}

export interface KeyboardProps {
    layoutModel: RenderableLayoutModel;
    prevLayoutModel: RenderableLayoutModel;
    keyMovements: KeyMovement[];
    vizType: VisualizationType;
    // This only works in Harmonic staggering; otherwise keycaps overlap!
    hexagons?: boolean;
    mappingDiff?: Record<string, MappingChange>;
    // Shift and AltGr level characters for the key levels visualization; parallel to keyWidths.
    keyLevels?: KeyLevels;
    // Overlay rendered between the base and label layers (e.g. stagger or bigram lines).
    children?: ComponentChildren;
}

interface KeyboardLayerProps extends Omit<KeyboardProps, 'children'> {
    layer: 'base' | 'label';
}

// Renders a full keyboard: the base keycap layer, then the overlay children, then the label
// layer on top. This base→children→label ordering is what every caller needs.
export function Keyboard({children, ...rest}: KeyboardProps) {
    return <>
        <KeyboardLayer {...rest} layer="base"/>
        {children}
        <KeyboardLayer {...rest} layer="label"/>
    </>;
}

export interface FunctionRowProps {
    layoutModel: LayoutModel;
    keyMovements: KeyMovement[];
    vizType: VisualizationType;
}

// The function row has no entries in the model's matrices, so it gets none of the
// per-key visualizations: just its colour, and the unit size the key size view shows.
export function FunctionRow({layoutModel, keyMovements, vizType}: FunctionRowProps) {
    const layers: ('base' | 'label')[] = ['base', 'label'];
    return layers.map((layer) => keyMovements.map((movement) => {
        const {label} = movement.next ?? movement.prev!;
        const knob = label === knobMarker;
        const keySizeViz = vizType === VisualizationType.LayoutKeySize;
        const newRow = movement.next?.row ?? getEntryOrExitRow(movement.prev!.row);
        const newCol = movement.next?.colPos ?? movement.prev!.colPos;
        return <Key
            label={keySizeViz || knob ? "" : label}
            // The knob takes the colour of the key next to it.
            backgroundClass={keySizeViz ? (getKeySizeClass(1) ?? "")
                : functionKeyColor(layoutModel, knob ? "F12" : label)}
            round={knob}
            row={newRow}
            col={newCol}
            width={1}
            height={1}
            showHomeMarker={false}
            prevRow={movement.prev?.row ?? getEntryOrExitRow(movement.next!.row)}
            prevCol={movement.prev?.colPos ?? movement.next!.colPos}
            prevWidth={1}
            vizType={vizType}
            layer={layer}
            key={`${label}-${newRow}-${newCol}-${layer}`}
        />
    }));
}

export function getEffortClass(effort: number | null) {
    if (effort === null || Number.isNaN(effort)) return "";
    if (effort < 1) return "home-key";
    return "effort-" + (effort * 10);
}

const ribbonClassByDiff: Record<MappingChange, string | undefined> = {
    [MappingChange.SamePosition]: undefined,
    [MappingChange.SameFinger]: "same-finger",
    [MappingChange.SameHand]: "same-hand",
    [MappingChange.SwapHands]: "swap-hands",
};

const bgClassByFinger: Record<Finger, string> = {
    [Finger.LThumb]: "lthumb",
    [Finger.RThumb]: "rthumb",
    [Finger.LIndex]: "lindex",
    [Finger.RIndex]: "rindex",
    [Finger.LMiddle]: "middy",
    [Finger.RMiddle]: "middy",
    [Finger.LRing]: "ringy",
    [Finger.RRing]: "ringy",
    [Finger.LPinky]: "pinky",
    [Finger.RPinky]: "pinky",
};

function getFingeringClasses(layoutModel: LayoutModel, row: number, col: number, label: string) {
    const fingerOrNull = layoutModel.mainFingerAssignment[row][col];
    const bgClass = fingerOrNull === null ? "" : bgClassByFinger[fingerOrNull];
    const borderClass = isHomeKey(layoutModel, row, col) ? "home-key-border"
        : isCommandKey(label) ? "command-key-border"
            : "";
    return `${bgClass} ${borderClass}`;
}

function getEntryOrExitRow(row: number): number {
    return row < 2 ? row - 3 : row + 4;
}

function keyBackgroundClass(
    vizType: VisualizationType,
    // model will be (full) LayoutModel when vizType !== SemiErgoExplorer.
    model: RenderableLayoutModel,
    row: KeyboardRows,
    col: number,
    label: string,
    capSize: number,
): string {
    switch (vizType) {
        case VisualizationType.MappingShiftLevels:
            // Highlight the modifier that the AltGr level belongs to. On some boards, this is the Shaft key.
            if (label === "AltGr" || label === "⇩") return "altgr-key";
            break;
        case VisualizationType.LayoutKeySize:
            return getKeySizeClass(capSize) ?? "";
        case VisualizationType.LayoutKeyEffort:
            return getEffortClass((model as LayoutModel).singleKeyEffort[row][col]);
        case VisualizationType.LayoutFingering:
            return getFingeringClasses(model as LayoutModel, row, col, label);
    }
    if (isHomeKey(model, row, col)) return "home-key";
    return (model.keyColorClass ?? defaultKeyColor)(label, row, col);
}

function KeyboardLayer({layoutModel, prevLayoutModel, keyMovements, mappingDiff, keyLevels, vizType, layer, hexagons}: KeyboardLayerProps) {
    return keyMovements.map((movement) => {
        // key decorations always come from the next layout model, unless a key is exiting.
        const {label, row, col, keyCapWidth} = movement.next ?? movement.prev!;
        const model = movement.next ? layoutModel : prevLayoutModel;

        const capHeight = keyCapHeight(model, row, col);
        const capSize = Math.max(keyCapWidth, capHeight);
        const bgClass = keyBackgroundClass(vizType, model, row, col, label, capSize)
            || (!label ? "unlabeled" : "");
        const ribbonClass = vizType === VisualizationType.MappingDiff && lettersAndVIP.test(label) && mappingDiff
            ? ribbonClassByDiff[mappingDiff[label]]
            : undefined;
        let frequencyCircleRadius: number | undefined;
        if (vizType === VisualizationType.MappingFrequeny) {
            const freq = Math.sqrt(singleCharacterFrequencies[label.toUpperCase()] / singleCharacterFrequencies['E']);
            frequencyCircleRadius = freq * keyUnit / 2;
        }
        // This would be a generically better approach than the current left-aligning,
        // but for the Escape key on Ergoplank, left-align is actually better.
        // const capColPos = colPos + (slotWidth - capWidth)/2;

        // Levels only apply to keys of the current layout, not to ones that are exiting.
        const levels = movement.next && keyLevels;
        let displayLabel = levels?.base[row]?.[col] ?? label;
        if (vizType === VisualizationType.LayoutKeySize) {
            displayLabel = capSize > 1 ? `${formatDecimal(capSize)}` : "";
        }
        if (vizType === VisualizationType.SemiErgoExplorer) {
            displayLabel = capSize > 1 ? `${formatDecimal(capSize)}` : label;
        }

        const newRow = movement.next?.row ?? getEntryOrExitRow(movement.prev!.row);
        const newCol = movement.next?.colPos ?? movement.prev!.colPos;
        return <Key
            label={displayLabel}
            backgroundClass={bgClass}
            ribbonClass={ribbonClass}
            row={newRow}
            col={newCol}
            width={keyCapWidth}
            height={capHeight}
            frequencyCircleRadius={frequencyCircleRadius}
            showHomeMarker={vizType === VisualizationType.LayoutKeySize && isHomeKey(model, row, col)}
            prevRow={movement.prev?.row ?? getEntryOrExitRow(movement.next!.row)}
            prevCol={movement.prev?.colPos ?? movement.next!.colPos}
            prevWidth={movement.prev?.keyCapWidth ?? keyCapWidth}
            vizType={vizType}
            layer={layer}
            hexagons={hexagons}
            shiftLabel={levels?.shift[row]?.[col] ?? undefined}
            altGrLabel={levels?.altGr[row]?.[col] ?? undefined}
            key={`${label}-${newRow}-${newCol}-${keyCapWidth}-${layer}`}
        />
    })
}

export const bigramClassByType: Record<BigramType, string> = {
    [BigramType.SameRow]: "same-row",
    [BigramType.NeighboringRow]: "neighboring-row",
    [BigramType.OppositeRow]: "opposite-row",
    [BigramType.OppositeLateral]: "opposite-lateral",
    [BigramType.AltFinger]: "alt-finger",
    [BigramType.PianoAltFinger]: "piano-alt-finger",
    // for now, use the same color to not overload the graphs
    [BigramType.PianoScissor]: "piano-alt-finger",
    [BigramType.SameFinger]: "same-finger-bigram",
    [BigramType.OtherHand]: "",
    [BigramType.InvolvesThumb]: ""
}

export interface BigramLinesProps {
    bigrams: BigramMovement[];
    hexagons?: boolean;
}

export function BigramLines({bigrams, hexagons}: BigramLinesProps) {
    return bigrams.map((pair) => {
        const offset = Math.abs(pair.a.col - pair.b.col);
        return pair.draw && <line
            x1={keyUnit * (pair.a.colPos + 0.5)} y1={rowCenterY(pair.a.row, hexagons) - keyUnit * offset / 10}
            x2={keyUnit * (pair.b.colPos + 0.5)} y2={rowCenterY(pair.b.row, hexagons)}
            className={`bigram-line bigram-rank-${pair.rank} ${bigramClassByType[pair.type]}`}/>
    });
}

export interface StaggerLinesProps {
    layoutModel: LayoutModel;
    previousLayoutModel: LayoutModel;
    layoutSplit: boolean;
    keyMovements: KeyMovement[];
    hexagons?: boolean;
}

export function StaggerLines({layoutModel, previousLayoutModel, layoutSplit, keyMovements, hexagons}: StaggerLinesProps) {
    // Extract current and previous positions from key movements
    const currentKeyPositions = keyMovements.map(m => m.next ?? m.prev!);
    const previousKeyPositions = keyMovements.map(m => m.prev ?? m.next!);

    // we get the actual colPos instead of adding 1, 2, 3 to the index finger column,
    // because keys might not have width 1.
    const leftHomePositions = currentKeyPositions.filter((kp) =>
        kp.row === KeyboardRows.Home && kp.col <= layoutModel.leftHomeIndex && kp.col > layoutModel.leftHomeIndex - 4
    ).map((kp) => kp.colPos);
    const rightHomePositions = currentKeyPositions.filter((kp) =>
        kp.row === KeyboardRows.Home && kp.col >= layoutModel.rightHomeIndex && kp.col < layoutModel.rightHomeIndex + 4
    ).map((kp) => kp.colPos);
    
    const prevLeftHomePositions = previousKeyPositions.filter((kp) =>
        kp.row === KeyboardRows.Home && kp.col <= previousLayoutModel.leftHomeIndex && kp.col > previousLayoutModel.leftHomeIndex - 4
    ).map((kp) => kp.colPos);
    const prevRightHomePositions = previousKeyPositions.filter((kp) =>
        kp.row === KeyboardRows.Home && kp.col >= previousLayoutModel.rightHomeIndex && kp.col < previousLayoutModel.rightHomeIndex + 4
    ).map((kp) => kp.colPos);

    const leftHandOffsets = layoutSplit ? [0, 0, 0, 0] : [0.5, 0.25, 0, -0.25];
    const rightHandOffsets = leftHandOffsets.map((x) => -x);
    // This uses object identity comparison and only works, because the models actually reference the same array.
    const rightKeyboardOffsets = layoutModel.symmetricStagger
        ? layoutModel.staggerOffsets.map((x) => -x)
        : layoutModel.staggerOffsets;
    return <>
        <OneHandStaggerLines
            homePositions={leftHomePositions}
            prevHomePositions={prevLeftHomePositions}
            staggerOffsets={leftHandOffsets}
            className="hand-stagger-line hand-stagger-line-left"
            hexagons={hexagons}
        />
        <OneHandStaggerLines
            homePositions={rightHomePositions}
            prevHomePositions={prevRightHomePositions}
            staggerOffsets={rightHandOffsets}
            className="hand-stagger-line hand-stagger-line-right"
            hexagons={hexagons}
        />
        <OneHandStaggerLines
            homePositions={leftHomePositions}
            prevHomePositions={prevLeftHomePositions}
            staggerOffsets={layoutModel.staggerOffsets}
            className="stagger-line stagger-line-left"
            hexagons={hexagons}
        />
        <OneHandStaggerLines
            homePositions={rightHomePositions}
            prevHomePositions={prevRightHomePositions}
            staggerOffsets={rightKeyboardOffsets}
            className="stagger-line stagger-line-right"
            hexagons={hexagons}
        />
    </>
}

export interface OneHandStaggerLinesProps {
    // Same unit as colPos. The row is always the home row.
    homePositions: number[];
    prevHomePositions: number[];
    // Three numbers, measure in units of key width (thus 0, 0.25, or 0.5) for the number, upper, and lower row,
    // all in relation to the homeRow. (Either above or below home row numbers should be negative to keep the direction.
    // And for the home row it should be 0.)
    staggerOffsets: number[];
    className: string;
    hexagons?: boolean;
}

export function OneHandStaggerLines({homePositions, prevHomePositions, staggerOffsets, className, hexagons}: OneHandStaggerLinesProps) {
    // it's simpler to draw this with separate lines instead of a nice continuous SVG path...
    // Set coordinates as if homePositions were [0, 1, 2, 3], then use CSS to offset to actual positions
    const results = [] as JSX.Element[];
    homePositions.forEach((homePos, index) => {
        const prevHomePos = prevHomePositions[index];
        // Calculate offset from normalized position 0, 1, 2, 3
        const currentOffset = homePos - index;
        const previousOffset = prevHomePos - index;
        
        for (let row = 0; row < staggerOffsets.length - 1; row++) {
            // Coordinates relative to normalized position (as if home keys were at 0, 1, 2, 3)
            const x1Normalized = keyUnit * (index + 0.5 + staggerOffsets[row]);
            const y1 = rowCenterY(row, hexagons);
            const x2Normalized = keyUnit * (index + 0.5 + staggerOffsets[row + 1]);
            const y2 = rowCenterY(row + 1, hexagons);
            
            // CSS custom properties for animation: translate from previous offset to current offset
            const style = {
                '--from-offset': `${keyUnit * previousOffset}px`,
                '--to-offset': `${keyUnit * currentOffset}px`,
            };
            
            results.push(<g
                key={`${row},${homePos},${index}`}
                style={style}
                className={`${className} stagger-line-animating`}
            >
                <line
                    x1={x1Normalized} y1={y1}
                    x2={x2Normalized} y2={y2}
                />
            </g>)
        }
    })
    return results;
}
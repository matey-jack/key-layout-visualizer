import {render} from '@testing-library/preact';
import {describe, expect, it} from 'vitest';
import {FunctionRow, Keyboard} from './KeyboardSvg.tsx';
import {qwertyMapping} from "../mapping/baseMappings.ts";
import {VisualizationType} from "../base-model.ts";
import {ansiIBMLayoutModel, createAN65} from "./ansiLayoutModel.ts";
import {functionRowPositions, knobMarker} from "./function-row.ts";
import {defaultTotalWidth, fillMapping, getKeyMovements, getKeyPositions} from "./layout-functions.ts";

// Test key rendering
describe('Key rendering', () => {
    it('renders correct number of keys for ANSI', () => {
        const charMap = fillMapping(ansiIBMLayoutModel, qwertyMapping);
        const keyPositions = getKeyPositions(ansiIBMLayoutModel, true, charMap!)
        const keyMovements = getKeyMovements(keyPositions, keyPositions);
        const {container} = render(<Keyboard
            layoutModel={ansiIBMLayoutModel}
            prevLayoutModel={ansiIBMLayoutModel}
            keyMovements={keyMovements}
            vizType={VisualizationType.LayoutKeyEffort}
            mappingDiff={{}}
        />);
        const keys = container.querySelectorAll('rect.key-outline:not(.key-side-left):not(.key-side-bottom)');
        expect(keys.length).toBe(14 + 14 + 13 + 12 + 8);
    });
});

describe('Function row rendering', () => {
    const an65 = createAN65(ansiIBMLayoutModel);
    const renderRow = (vizType: VisualizationType) => {
        const positions = functionRowPositions(an65, false, defaultTotalWidth);
        return render(<svg>
            <title>Function row</title>
            <FunctionRow layoutModel={an65} keyMovements={getKeyMovements(positions, positions)} vizType={vizType}/>
        </svg>).container;
    };

    it('draws the knob of a 16u board as an unlabeled circle next to 13 keys', () => {
        const container = renderRow(VisualizationType.LayoutPlain);

        expect(container.querySelectorAll('circle.key-outline')).toHaveLength(1);
        expect(container.querySelectorAll('rect.key-outline:not(.key-side-left):not(.key-side-bottom)'))
            .toHaveLength(13);
        const labels = [...container.querySelectorAll('text.key-label')].map((t) => t.textContent);
        expect(labels).not.toContain(knobMarker);
        expect(labels).toHaveLength(13);
    });

    it('gives the knob a shaded cylinder side in the isometric views only', () => {
        expect(renderRow(VisualizationType.LayoutPlain).querySelectorAll('path.knob-side-shade')).toHaveLength(1);
        expect(renderRow(VisualizationType.MappingDiff).querySelectorAll('path.knob-side-shade')).toHaveLength(0);
    });
});

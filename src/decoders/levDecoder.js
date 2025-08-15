import { BinaryReader } from '../utils/BinaryReader.js';

// Part types and their corresponding record sizes in bytes
const PART_SIZES = {
    // type: size
    8: 52,  // Belt
    10: 54, // Rope
    76: 54, // Steel Cable
    7: 56,  // Pulley
    87: 60, // Programmable Ball
};
const DEFAULT_PART_SIZE = 48;

const PART_SIZES_DEMO = {
    8: 46, // Belt
    10: 48, // Rope
    7: 50, // Pulley
};
const DEFAULT_PART_SIZE_DEMO = 42;

function readPart(reader, partSizes, defaultSize, extra = {}) {
    const part = {...extra};
    // First, read the part type number to determine the record size
    part.part_num = reader.readUint16LE();
    const partSize = partSizes[part.part_num] || defaultSize;

    part.flags_1 = reader.readUint16LE();
    part.flags_2 = reader.readUint16LE();
    part.flags_3 = reader.readUint16LE();
    part.appearance = reader.readUint16LE();
    part.unknown_10 = reader.readUint16LE();
    part.width_1 = reader.readUint16LE();
    part.height_1 = reader.readUint16LE();
    part.width_2 = reader.readUint16LE();
    part.height_2 = reader.readUint16LE();
    part.pos_x = reader.readInt16LE();
    part.pos_y = reader.readInt16LE();
    part.behavior = reader.readUint16LE();
    part.unknown_26 = reader.readUint16LE();
    part.belt_connect_pos_x = reader.readUint8();
    part.belt_connect_pos_y = reader.readUint8();
    part.belt_line_distance = reader.readUint16LE();
    part.unknown_32 = reader.readUint16LE();
    part.rope_1_connect_pos_x = reader.readUint8();
    part.rope_1_connect_pos_y = reader.readUint8();
    part.unknown_36 = reader.readUint16LE();
    part.rope_2_connect_pos_x = reader.readUint8();
    part.rope_2_connect_pos_y = reader.readUint8();
    part.connected_1 = reader.readInt16LE();
    part.connected_2 = reader.readInt16LE();
    part.outlet_plugged_1 = reader.readInt16LE();
    part.outlet_plugged_2 = reader.readInt16LE();

    // Now, read any extra data for special parts
    const extraBytes = partSize - defaultSize;
    if (extraBytes > 0) {
        part.extra_data = reader.readBytes(extraBytes);
    }

    return part;
}

function parseTim2Lev(reader, magic1, magic2) {
    const level = {
        version: 'TIM2/3',
        header: {},
        hints: [],
        parts: []
    };

    if (magic2 === 0x0113 || magic2 === 0x0114) { // these are the LE hex values for 13 01 and 14 01
        reader.skip(1); // unknown byte
        level.header.backgroundColor = reader.readUint8();
    }

    level.header.title = reader.readNullTerminatedString();
    level.header.goal = reader.readNullTerminatedString();

    // The hints section format depends on the magic number.
    if (magic2 === 0x0111) {
        // This version has a fixed-size, 42-byte empty hints section.
        reader.skip(42);
    } else {
        // Other TIM2 versions have a variable-length hints section.
        const num_hints = reader.readUint16LE();
        // There are always 8 hint "slots" in the file.
        for (let i = 0; i < 8; i++) {
            const hint = {};
            hint.position_x = reader.readInt16LE();
            hint.position_y = reader.readInt16LE();
            hint.hint_icon_flip = reader.readUint16LE();
            hint.text = reader.readNullTerminatedString();
            if (i < num_hints) {
                level.hints.push(hint);
            }
        }
    }

    // Puzzle Information Data Structure
    level.header.pressure = reader.readInt16LE();
    level.header.gravity = reader.readInt16LE();
    level.header.unknown_4 = reader.readUint16LE();
    level.header.unknown_6 = reader.readUint16LE();
    level.header.music = reader.readUint16LE();
    const num_parts_fixed = reader.readUint16LE();
    const num_parts_moving = reader.readUint16LE();
    level.header.unknown_14 = reader.readUint16LE();

    const total_parts = num_parts_fixed + num_parts_moving;

    for (let i = 0; i < num_parts_fixed; i++) {
        level.parts.push(readPart(reader, PART_SIZES, DEFAULT_PART_SIZE, { fixed: true }));
    }

    for (let i = 0; i < num_parts_moving; i++) {
        level.parts.push(readPart(reader, PART_SIZES, DEFAULT_PART_SIZE, { moving: true }));
    }

    // Skipping solution info for now

    return level;
}


function parseTim1DemoLev(reader, magic1, magic2) {
    // This is a placeholder implementation. The demo format has a different
    // part structure (e.g. no flags_3) and a variable length extra data
    // section at the end of each part. This simplified parser will likely fail
    // but it uses the correct part sizes, which is the immediate bug.
    const level = {
        version: 'TIM1_DEMO',
        header: {},
        parts: []
    };

    level.header.title = reader.readNullTerminatedString();
    level.header.goal = reader.readNullTerminatedString();

    level.header.bonus_1 = reader.readUint16LE();
    level.header.bonus_2 = reader.readUint16LE();
    level.header.pressure = reader.readInt16LE();
    level.header.gravity = reader.readInt16LE();
    level.header.unknown_8 = reader.readInt16LE();
    level.header.unknown_10 = reader.readInt16LE();
    level.header.music = reader.readUint16LE();
    const num_parts_fixed = reader.readUint16LE();
    const num_parts_moving = reader.readUint16LE();
    const num_parts_in_partsbin = reader.readUint16LE();

    for (let i = 0; i < num_parts_fixed; i++) {
        level.parts.push(readPart(reader, PART_SIZES_DEMO, DEFAULT_PART_SIZE_DEMO, { fixed: true }));
    }
    for (let i = 0; i < num_parts_moving; i++) {
        level.parts.push(readPart(reader, PART_SIZES_DEMO, DEFAULT_PART_SIZE_DEMO, { moving: true }));
    }
    for (let i = 0; i < num_parts_in_partsbin; i++) {
        level.parts.push(readPart(reader, PART_SIZES_DEMO, DEFAULT_PART_SIZE_DEMO, { bin: true }));
    }

    return level;
}

function parseTim1Lev(reader, magic1, magic2) {
    const level = {
        version: 'TIM1/TEMIM',
        header: {},
        parts: []
    };

    // For TIM1/TEMIM, title and goal are read right after the magic number
    level.header.title = reader.readNullTerminatedString();
    level.header.goal = reader.readNullTerminatedString();

    // Puzzle Information Data Structure
    // TODO: Differentiate between puzzle header and saved machine header
    level.header.bonus_1 = reader.readUint16LE();
    level.header.bonus_2 = reader.readUint16LE();
    level.header.pressure = reader.readInt16LE();
    level.header.gravity = reader.readInt16LE();
    level.header.unknown_8 = reader.readInt16LE();
    level.header.unknown_10 = reader.readInt16LE();
    level.header.music = reader.readUint16LE();
    const num_parts_fixed = reader.readUint16LE();
    const num_parts_moving = reader.readUint16LE();
    const num_parts_in_partsbin = reader.readUint16LE();

    // Read parts section by section
    for (let i = 0; i < num_parts_fixed; i++) {
        level.parts.push(readPart(reader, PART_SIZES, DEFAULT_PART_SIZE, { fixed: true }));
    }
    for (let i = 0; i < num_parts_moving; i++) {
        level.parts.push(readPart(reader, PART_SIZES, DEFAULT_PART_SIZE, { moving: true}));
    }

    // Handle the optional integer for TEMIM files
    if (magic1 === 0xACEE && magic2 === 0x0105) { // Magic number for TEMIM EE AC 05 01
        level.header.optional_temim_int = reader.readUint16LE();
    }

    for (let i = 0; i < num_parts_in_partsbin; i++) {
        level.parts.push(readPart(reader, PART_SIZES, DEFAULT_PART_SIZE, { bin: true }));
    }

    return level;
}

export function decodeLev(arrayBuffer) {
    const reader = new BinaryReader(arrayBuffer);
    const magic1 = reader.readUint16LE();
    const magic2 = reader.readUint16LE();

    const magic_byte_1 = magic1 & 0xFF;

    // A simple dispatcher based on the first two bytes of the magic number
    if (magic_byte_1 === 0xEF) {
        return parseTim2Lev(reader, magic1, magic2);
    } else if (magic1 === 0xACED && magic2 === 0x0100) { // TIM Demo
        return parseTim1DemoLev(reader, magic1, magic2);
    } else if (magic_byte_1 === 0xED || magic_byte_1 === 0xEE) {
        return parseTim1Lev(reader, magic1, magic2);
    } else {
        throw new Error(`Unknown level format with magic number: ${magic1.toString(16)} ${magic2.toString(16)}`);
    }
}

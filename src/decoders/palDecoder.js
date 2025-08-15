import { BinaryReader } from '../utils/BinaryReader.js';

/**
 * Converts a 6-bit color channel value (0-63) to an 8-bit value (0-255).
 */
function conv_6bit_to_8bit(sixBitColor) {
    return (sixBitColor << 2) | (sixBitColor >> 4);
}

/**
 * Decodes the VGA palette format (TIM1/TIM2).
 * @param {BinaryReader} reader A BinaryReader for the palette file.
 * @returns {Array<Array<number>>} An array of [r, g, b] color triplets.
 */
function decodeVgaPal(reader) {
    const colors = [];
    reader.seek(8); // Skip "PAL:" chunk header

    const vga_magic = new TextDecoder('ascii').decode(reader.readBytes(4));
    if (vga_magic !== 'VGA:') throw new Error('Invalid VGA: magic string.');
    const vga_size = reader.readUint32LE();

    if (vga_size % 3 !== 0) {
        throw new Error(`Invalid VGA chunk size: ${vga_size} is not divisible by 3.`);
    }

    const num_colors = vga_size / 3;
    for (let i = 0; i < num_colors; i++) {
        const r6 = reader.readUint8();
        const g6 = reader.readUint8();
        const b6 = reader.readUint8();
        colors.push([conv_6bit_to_8bit(r6), conv_6bit_to_8bit(g6), conv_6bit_to_8bit(b6)]);
    }

    // Replicate the transparent color logic from the python source
    const isColor0Black = colors.length > 0 && colors[0][0] === 0 && colors[0][1] === 0 && colors[0][2] === 0;
    let otherBlackFound = false;
    for (let i = 1; i < 16 && i < colors.length; i++) {
        if (colors[i][0] === 0 && colors[i][1] === 0 && colors[i][2] === 0) {
            otherBlackFound = true;
            break;
        }
    }
    const transparentIndex = (isColor0Black && otherBlackFound) ? 0 : null;

    return { colors, transparentIndex };
}

/**
 * Decodes the RIFF palette format (TIM3).
 * @param {BinaryReader} reader A BinaryReader for the palette file.
 * @returns {Array<Array<number>>} An array of [r, g, b] color triplets.
 */
function decodeRiffPal(reader) {
    const colors = [];
    reader.seek(24); // Seek to the start of the color data

    while (!reader.isEOF()) {
        const r = reader.readUint8();
        const g = reader.readUint8();
        const b = reader.readUint8();
        reader.skip(1); // Skip the 4th (unused) byte
        colors.push([r, g, b]);
    }
    return { colors, transparentIndex: null }; // Assume no transparency for RIFF palettes for now
}

/**
 * Decodes a TIM-format .PAL file, dispatching to the correct decoder.
 * @param {ArrayBuffer} arrayBuffer The raw data of the .PAL file.
 * @returns {Array<Array<number>>} An array of [r, g, b] color triplets.
 */
export function decodePal(arrayBuffer) {
    const reader = new BinaryReader(arrayBuffer);
    const magic = new TextDecoder('ascii').decode(reader.readBytes(4));
    reader.seek(0); // Reset reader for the actual decoding function

    if (magic === 'RIFF') {
        const palMagic = new TextDecoder('ascii').decode(arrayBuffer.slice(8, 16));
        if (palMagic === 'PAL data') {
             return decodeRiffPal(reader);
        }
    } else if (magic === 'PAL:') {
        return decodeVgaPal(reader);
    }

    throw new Error('Unknown or unsupported .PAL file format.');
}

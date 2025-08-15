import { BinaryReader } from '../utils/BinaryReader.js';
import { decodeScn } from './scnDecoder.js';

/**
 * Decodes a TIM-format .BMP file, which is a container for "SCN" encoded images.
 * The file consists of BMP:, INF:, SCN:, and OFS: chunks.
 *
 * @param {ArrayBuffer} arrayBuffer The raw data of the .BMP file.
 * @returns {Array<Object>} An array of decoded sub-image objects, each with { width, height, pixelData }.
 */
export function decodeT12Bmp(arrayBuffer) {
    const reader = new BinaryReader(arrayBuffer);
    const decoded_images = [];

    // --- 1. Parse Chunk Headers ---
    const bmp_magic = String.fromCharCode.apply(null, reader.readBytes(4));
    if (bmp_magic !== 'BMP:') throw new Error('Invalid BMP: magic string.');
    reader.skip(4); // Skip BMP chunk size

    const inf_magic = String.fromCharCode.apply(null, reader.readBytes(4));
    if (inf_magic !== 'INF:') throw new Error('Invalid INF: magic string.');
    const size_inf = reader.readUint32LE();
    const inf_data_start = reader.offset;

    reader.seek(inf_data_start + size_inf);

    const scn_magic = new TextDecoder('ascii').decode(reader.readBytes(4));
    if (scn_magic !== 'SCN:') throw new Error('Invalid SCN: magic string.');
    const size_scn = reader.readUint32LE();
    const scn_data_start = reader.offset;

    reader.seek(scn_data_start + size_scn);

    const ofs_magic_bytes = reader.readBytes(4);
    const ofs_magic = new TextDecoder('ascii').decode(ofs_magic_bytes);

    if (ofs_magic !== 'OFF:') {
        const hex = Array.from(ofs_magic_bytes).map(b => b.toString(16).padStart(2, '0')).join(' ');
        throw new Error(`Invalid OFF: magic string. Expected "OFF:" but found "${ofs_magic}" (0x${hex}). This might be due to an incorrect chunk size. size_inf=${size_inf}, size_scn=${size_scn}`);
    }

    const size_off = reader.readUint32LE();
    const ofs_data_start = reader.offset;

    // --- 2. Parse INF data (sub-image dimensions) ---
    reader.seek(inf_data_start);
    const num_sub_imgs = reader.readUint16LE();
    const widths = [];
    const heights = [];
    for (let i = 0; i < num_sub_imgs; i++) {
        widths.push(reader.readUint16LE());
    }
    for (let i = 0; i < num_sub_imgs; i++) {
        heights.push(reader.readUint16LE());
    }

    // --- 3. Parse OFS data (sub-image offsets) ---
    reader.seek(ofs_data_start);
    const offsets = [];
    for (let i = 0; i < num_sub_imgs; i++) {
        offsets.push(reader.readUint32LE());
    }
    // Add the total size as the final offset to make size calculation easier
    offsets.push(size_scn);


    // --- 4. Decode each sub-image ---
    for (let i = 0; i < num_sub_imgs; i++) {
        const width = widths[i];
        const height = heights[i];

        const sub_image_offset_in_scn = offsets[i];
        const sub_image_size = offsets[i + 1] - sub_image_offset_in_scn;

        if (width === 0 || height === 0 || sub_image_size <= 0) {
            // Add a placeholder for empty/invalid sub-images
            decoded_images.push({
                width: width,
                height: height,
                pixelData: new Uint8Array(width * height)
            });
            continue;
        }

        const scn_sub_image_start = scn_data_start + sub_image_offset_in_scn;
        const scnData = new Uint8Array(arrayBuffer, scn_sub_image_start, sub_image_size);

        const pixelData = decodeScn(scnData, width, height, 0); // Assuming transparent color is 0

        decoded_images.push({ width, height, pixelData });
    }

    return decoded_images;
}

/**
 * Decodes image data from the proprietary "SCN:" chunk format.
 * This is a more faithful port of the Python implementation to fix distortion.
 *
 * @param {Uint8Array} scnData The raw byte data for a single SCN sub-image.
 * @param {number} width The width of the image.
 * @param {number} height The height of the image.
 * @param {number} transparentColor The palette index for transparency.
 * @returns {Uint8Array} A flat array of pixel palette indices (width * height).
 */
export function decodeScn(scnData, width, height, transparentColor = 0) {
    if (scnData.length < 2 || width === 0 || height === 0) {
        const transparentOutput = new Uint8Array(width * height);
        transparentOutput.fill(transparentColor);
        return transparentOutput;
    }

    const add_val = scnData[0];
    if (add_val === 0xff) {
        const transparentOutput = new Uint8Array(width * height);
        transparentOutput.fill(transparentColor);
        return transparentOutput; // Special case for "empty" images
    }

    let data_idx = 1;
    const finishedLines = [];
    let currentLine = []; // This array holds nibbles (0-15) for the current line

    const addPngLine = () => {
        // Pad the current line to the full width with transparent pixels
        while (currentLine.length < width) {
            currentLine.push(transparentColor);
        }
        // Add the completed line to our list of lines
        finishedLines.push(currentLine);
        // Reset for the next line
        currentLine = [];
    };

    while (data_idx < scnData.length) {
        const ctrl_byte = scnData[data_idx++];
        const cmd = ctrl_byte >> 6;
        const payload = ctrl_byte & 0x3f;

        if (cmd === 0) { // 00...: New line or Terminator
            if (payload === 0 && data_idx < scnData.length && scnData[data_idx] === 0x40) {
                data_idx++; // Consume the 0x40
                break; // End of sub-image data
            }

            let move_left = payload;
            const next_byte = scnData[data_idx];
            if (((next_byte >> 6) === 0) && (next_byte !== 0)) {
                move_left = (next_byte << 6) | payload;
                data_idx++;
            }

            // This is the crucial logic from the Python code.
            // The indent for the *next* line is calculated based on the length of the *current* line.
            const indentForNextLine = currentLine.length - move_left;

            addPngLine();

            if (indentForNextLine > 0) {
                for (let i = 0; i < indentForNextLine; i++) {
                    currentLine.push(transparentColor);
                }
            }
            continue;
        }

        if (cmd === 1) { // 01...: Transparent run
            for (let i = 0; i < payload; i++) {
                currentLine.push(transparentColor);
            }
            continue;
        }

        if (cmd === 2) { // 10...: RLE run
            const color_byte = scnData[data_idx++];
            const color = (color_byte + add_val) & 0x0f;
            for (let i = 0; i < payload; i++) {
                currentLine.push(color);
            }
            continue;
        }

        if (cmd === 3) { // 11...: Raw run
            const num_pixels = payload;
            const num_bytes = (num_pixels + 1) >> 1;

            for (let i = 0; i < num_pixels; i++) {
                const byte_idx_offset = Math.floor(i / 2);
                const pixel_byte = scnData[data_idx + byte_idx_offset];
                const is_high_nibble = (i % 2) === 0;
                const nibble = is_high_nibble ? (pixel_byte >> 4) : (pixel_byte & 0x0f);
                const color = (nibble + add_val) & 0x0f;
                currentLine.push(color);
            }
            data_idx += num_bytes;
            continue;
        }
    }

    // Handle any remaining line data after the loop
    if (currentLine.length > 0) {
        addPngLine();
    }

    // Ensure we have the correct number of lines for the given height
    while (finishedLines.length < height) {
        addPngLine();
    }

    // Flatten the array of lines into the final flat output buffer
    const output = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        const line = finishedLines[y] || [];
        for (let x = 0; x < width; x++) {
            output[y * width + x] = line[x] !== undefined ? line[x] : transparentColor;
        }
    }

    return output;
}

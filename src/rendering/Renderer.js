/**
 * Standard 16-color VGA Palette (in RGB arrays).
 */
export const VGA_PALETTE = [
    [0, 0, 0],       // 0: Black
    [0, 0, 170],     // 1: Blue
    [0, 170, 0],     // 2: Green
    [0, 170, 170],   // 3: Cyan
    [170, 0, 0],     // 4: Red
    [170, 0, 170],   // 5: Magenta
    [170, 85, 0],    // 6: Brown (Dark Yellow)
    [170, 170, 170], // 7: Light Gray
    [85, 85, 85],    // 8: Dark Gray
    [85, 85, 255],   // 9: Light Blue
    [85, 255, 85],   // 10: Light Green
    [85, 255, 255],  // 11: Light Cyan
    [255, 85, 85],   // 12: Light Red
    [255, 85, 255],  // 13: Light Magenta
    [255, 255, 85],  // 14: Yellow
    [255, 255, 255]  // 15: White
];

/**
 * Renders a decoded image onto a canvas.
 *
 * @param {Object} decodedImage An object with { width, height, pixelData }.
 * @param {HTMLCanvasElement} canvas The canvas element to draw on.
 * @param {Array<Array<number>>} palette An array of [r, g, b] color triplets.
 * @param {number} transparentColorIndex The palette index to treat as transparent.
 */
export function renderImage(decodedImage, canvas, palette, transparentColorIndex = null, flipHoriz = false, flipVert = false) {
    if (!decodedImage || !canvas || !palette) {
        console.error("RenderImage requires a decoded image, a canvas, and a palette.");
        return;
    }

    const { width, height, pixelData } = decodedImage;

    // This is necessary to set the drawing buffer size. The CSS controls the display size.
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        console.error("Could not get 2D context from canvas.");
        return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const imageData = ctx.createImageData(width, height);
    const rgbaData = imageData.data;

    for (let i = 0; i < pixelData.length; i++) {
        const paletteIndex = pixelData[i];
        const dataPos = i * 4;

        if (transparentColorIndex !== null && paletteIndex === transparentColorIndex) {
            rgbaData[dataPos] = 0;     // R
            rgbaData[dataPos + 1] = 0; // G
            rgbaData[dataPos + 2] = 0; // B
            rgbaData[dataPos + 3] = 0; // A (Transparent)
        } else {
            const [r, g, b] = palette[paletteIndex] || [255, 0, 255]; // Default to magenta for invalid index
            rgbaData[dataPos] = r;     // R
            rgbaData[dataPos + 1] = g; // G
            rgbaData[dataPos + 2] = b; // B
            rgbaData[dataPos + 3] = 255; // A (Opaque)
        }
    }

    if (flipHoriz || flipVert) {
        const scaleX = flipHoriz ? -1 : 1;
        const scaleY = flipVert ? -1 : 1;

        const transX = flipHoriz ? width : 0;
        const transY = flipVert ? height : 0;

        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.putImageData(imageData, 0, 0);
        ctx.translate(transX, transY);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(tempCanvas, 0, 0);
    } else {
        ctx.putImageData(imageData, 0, 0);
    }

}

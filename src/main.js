import { decodeT12Bmp } from './decoders/t12BmpDecoder.js';
import { decodePal } from './decoders/palDecoder.js';
import { decodeLev } from './decoders/levDecoder.js';
import { VGA_PALETTE, renderImage } from './rendering/Renderer.js';
import { renderLevel } from './rendering/levelRenderer.js';
import { ResourceArchive } from './utils/ResourceArchive.js';
import { dragStart, drop } from './utils/dnd.js';

console.log("Timgres-JS loaded.");

document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('fileInput');
    const fileListElement = document.getElementById('fileList');
    const canvas = document.getElementById('canvas');
    const subImageContainer = document.getElementById('subImageContainer');
    const infoTextElement = document.getElementById('infoText');
    const canvasContainer = document.getElementById('canvasContainer');

    if (!fileInput || !fileListElement || !canvas || !subImageContainer || !infoTextElement) {
        console.error("A required DOM element was not found.");
        return;
    }

    let currentArchive = null;
    let activePalette = {
        colors: VGA_PALETTE,
        transparentIndex: 0
    };

    let dragging = null;

    function renderBinPart(binPart) {
        const image = binPart.image;
        image.draggable = true;
        const container = document.createElement('div');
        container.className = "partContainer";
        container.appendChild(image);

        const counter = document.createElement('div');
        counter.className = "count";
        counter.innerText = binPart.count;
        container.appendChild(counter);

        subImageContainer.appendChild(container);

        image.addEventListener('dragstart', (event) => {
            if (image instanceof HTMLCanvasElement) {
                dragStart(event, image);
                dragging = binPart;
            }
        });

        // TODO: ropes and belts
    }

    function renderPart(binPart) {
        const image = binPart.image;
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = image.width;
        tempCanvas.height = image.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(image, 0, 0);

        tempCanvas.draggable = true;
        tempCanvas.style.position = "absolute";
        tempCanvas.style.left = binPart.x + "px";
        tempCanvas.style.top = binPart.y + "px";
        tempCanvas.draggable = true;

        tempCanvas.addEventListener('dragstart', (event) => {
            dragStart(event, tempCanvas);
            dragging = tempCanvas;
        });

        canvasContainer.appendChild(tempCanvas);

    }
    
    // --- 1. Load Archive ---
    fileInput.addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        console.log(`Loading ZIP file: ${file.name}...`);
        currentArchive = new ResourceArchive(file);
        fileListElement.innerHTML = '<li>Loading...</li>';
        // Reset to default on new load
        activePalette = { colors: VGA_PALETTE, transparentIndex: 0 };

        try {
            const filenames = await currentArchive.load();
            await loadPalette(currentArchive);
            populateFileList(filenames);
            console.log("Archive loaded successfully.");
        } catch (error) {
            console.error("Failed to load archive:", error);
            alert(`Error loading archive: ${error.message}`);
            fileListElement.innerHTML = '<li>Error loading archive.</li>';
        }
    });

    async function loadPalette(archive) {
        // Try to find a default palette file
        const palNames = ['TIM.PAL', 'TIM2.PAL'];
        let palData = null;
        for (const name of palNames) {
            palData = archive.getFileData(name);
            if (palData) {
                console.log(`Found palette file: ${name}`);
                break;
            }
        }

        if (palData) {
            try {
                const result = decodePal(palData);
                activePalette = {
                    colors: result.colors,
                    transparentIndex: result.transparentIndex
                };
                console.log("Successfully decoded palette.", `Transparent index: ${result.transparentIndex}`);
            } catch (e) {
                console.error("Failed to decode palette, falling back to default.", e);
                activePalette = { colors: VGA_PALETTE, transparentIndex: 0 };
            }
        } else {
            console.log("No default palette found in archive, using VGA default.");
            activePalette = { colors: VGA_PALETTE, transparentIndex: 0 };
        }
    }

    // --- 2. Populate UI file list ---
    function populateFileList(filenames) {
        fileListElement.innerHTML = ''; // Clear previous list
        filenames.forEach(filename => {
            const li = document.createElement('li');
            li.textContent = filename;
            li.dataset.filename = filename;
            const f = filename.toUpperCase();
            if (f.endsWith('.BMP') || f.endsWith('.LEV') || f.endsWith('.TIM') || f.endsWith('.GKC')) {
                li.style.color = 'blue'; // Highlight renderable files
            }
            fileListElement.appendChild(li);
        });
    }

    // --- 3. Handle file selection from the list ---
    fileListElement.addEventListener('click', (event) => {
        if (event.target.tagName !== 'LI' || !currentArchive) {
            return;
        }

        const filename = event.target.dataset.filename;
        if (!filename) return;

        console.log(`Clicked on: ${filename}`);

        const upperFilename = filename.toUpperCase();

        // Clear UI elements
        infoTextElement.textContent = '';
        subImageContainer.innerHTML = '';
        // Clear canvas? Maybe not, to allow comparing level parts with their graphics.

        try {
            const fileData = currentArchive.getFileData(filename);
            if (!fileData) {
                throw new Error(`Could not retrieve data for ${filename}`);
            }

            if (upperFilename.endsWith('.BMP')) {
                console.log(`Decoding BMP: ${filename}...`);
                const decodedImages = decodeT12Bmp(fileData);

                if (decodedImages && decodedImages.length > 0) {
                    // Render first image to main canvas by default
                    renderImage(decodedImages[0], canvas, activePalette.colors, activePalette.transparentIndex);
                    infoTextElement.textContent = `Displaying ${filename}. Found ${decodedImages.length} sub-images.`;

                    // Create thumbnails for all sub-images
                    decodedImages.forEach((img, index) => {
                        const thumbCanvas = document.createElement('canvas');
                        const aspectRatio = img.width / img.height;
                        thumbCanvas.height = 50;
                        thumbCanvas.width = 50 * aspectRatio;
                        renderImage(img, thumbCanvas, activePalette.colors, activePalette.transparentIndex);

                        thumbCanvas.title = `Sub-image ${index} (${img.width}x${img.height})`;
                        thumbCanvas.addEventListener('click', () => {
                            renderImage(img, canvas, activePalette.colors, activePalette.transparentIndex);
                        });
                        const container = document.createElement('div');
                        container.className = "partContainer";
                        container.appendChild(thumbCanvas)
                        subImageContainer.appendChild(container);
                    });

                } else {
                    infoTextElement.textContent = `No sub-images found in ${filename}.`;
                }
            } else if (upperFilename.endsWith('.LEV') || upperFilename.endsWith('.TIM') || upperFilename.endsWith('.GKC')) {
                console.log(`Decoding and Rendering Level: ${filename}...`);
                const level = decodeLev(fileData);
                const bin = renderLevel({
                    level,
                    archive: currentArchive,
                    canvas,
                    palette: activePalette,
                });
                bin.forEach(renderBinPart);
                infoTextElement.textContent = `Rendering Level: ${level.header.title || filename}`;
            } else {
                infoTextElement.textContent = `File type "${upperFilename.split('.').pop()}" is not supported for viewing.`;
            }

        } catch (error) {
            console.error(`Failed to process ${filename}:`, error);
            alert(`Failed to process ${filename}: ${error.message}`);
        }
    });

    canvas.addEventListener("dragover", (event) => {
        // prevent default to allow drop
        event.preventDefault();
    });

    canvas.addEventListener('drop', (event) => {
        event.preventDefault();
        if (dragging instanceof HTMLCanvasElement) {
            const pos = drop(event);
            dragging.style.left = pos.x + "px";
            dragging.style.top = pos.y + "px";
        } else {    
            dragging = {
                ...drop(event),
                ...dragging
            }
            renderPart(dragging);
        }
        dragging = null;
    });
});

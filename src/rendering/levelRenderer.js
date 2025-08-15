import { decodeT12Bmp } from '../decoders/t12BmpDecoder.js';
import { decodeAnm } from '../decoders/anmDecoder.js';
import { renderImage } from './Renderer.js';

/**
 * Renders a parsed level object to a canvas.
 * @param {Object} options
 * @param {Object} options.level The parsed level object from levDecoder.
 * @param {ResourceArchive} options.archive The resource archive instance.
 * @param {HTMLCanvasElement} options.canvas The main canvas to draw on.
 * @param {Object} options.palette The active palette object { colors, transparentIndex }.
 */
export function renderLevel({ level, archive, canvas, palette }) {
    if (!level || !archive || !canvas || !palette) {
        console.error("Level renderer called with missing arguments.");
        return;
    }

    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    console.log(`Rendering level: ${level.header.title || 'Untitled'} (Version: ${level.version})`);

    if (level.version === 'TIM2/3') {
        return renderTim2Level({ level, archive, canvas, palette });
    } else { // TIM1/TEMIM
        return renderTim1Level({ level, archive, canvas, palette });
    }

}

function renderTim1Level({ level, archive, canvas, palette }) {
    const ctx = canvas.getContext('2d');
    const T1_SHIFT_ALL_X = -8;
    const T1_SHIFT_ALL_Y = -8;

    const partsBinIndex = {};
    const partsBin = [];

    function addPartToBin(part, img) {
        if (partsBinIndex[part.part_num]) {
            partsBinIndex[part.part_num].count++;
        } else {
            const p = {
                part,
                image: img,
                count: 1
            };
            partsBinIndex[part.part_num] = p;
            partsBin.push(p);
        }
    }    

    for (const part of level.parts) {

        const graphicId = part.appearance || 0;

        switch (part.part_num) {
            case 1: // Brick wall
            case 46: // Pipe wall
            case 48: // Wood wall
            case 60: // Dirt wall
                renderWall(part, archive, ctx, palette, T1_SHIFT_ALL_X, T1_SHIFT_ALL_Y);
                break;
            case 8: // Belt
            case 10: // Rope
                // ... programmatic drawing logic ...
                if (part.bin) {
                    const img = document.createElement('img');
                    img.src = 'img/' + (part.part_num == 8 ? 'rubber-band.png' : 'rope.png');
                    img.width = 48;
                    addPartToBin(part, img);
                }
                break;


            default:
                const bmpFilename = `PART${part.part_num}.BMP`;
                const bmpData = archive.getFileData(bmpFilename);
                if (!bmpData) { 
                    console.warn(`Can't find ${bmpFilename}`);
                    continue;
                }
                const decodedImages = decodeT12Bmp(bmpData);
                const imageToRender = decodedImages[graphicId];

                const tempCanvas = document.createElement('canvas');

                const T1_FLIP_HORIZ_BIT = 0x10;
                const T1_FLIP_VERT_BIT = 0x20;

                const flipHoriz = (part.flags_2 & T1_FLIP_HORIZ_BIT) !== 0;
                const flipVert = (part.flags_2 & T1_FLIP_VERT_BIT) !== 0;

                renderImage(imageToRender, tempCanvas, palette.colors, palette.transparentIndex, flipHoriz, flipVert);

                if (!part.bin) {
                    const drawX = part.pos_x - T1_SHIFT_ALL_X;
                    const drawY = part.pos_y - T1_SHIFT_ALL_Y;

                    ctx.drawImage(tempCanvas, drawX, drawY);                
                } else {
                    addPartToBin(part, tempCanvas);
                }
                break;
        }
    }

    return partsBin;

}

function renderWall(part, archive, ctx, palette, shiftX, shiftY) {
    const WALL_PART_THICKNESS = 16;
    const WALL_TILE_SIZE = 16;

    const bmpFilename = `PART${part.part_num}.BMP`;
    const bmpData = archive.getFileData(bmpFilename);
    if (!bmpData) {
        console.warn(`Can't find ${bmpFilename}`);
        return;
    }
    const decodedImages = decodeT12Bmp(bmpData);

    let wallLength, incrX, incrY, firstSubImg, itemCenterAdd;

    if (part.height_1 === WALL_PART_THICKNESS) { // Horizontal
        itemCenterAdd = ((part.pos_x + 8) >> 4) + 1;
        wallLength = part.width_1 >> 4;
        incrX = WALL_TILE_SIZE;
        incrY = 0;
        firstSubImg = 0;
    } else if (part.width_1 === WALL_PART_THICKNESS) { // Vertical
        itemCenterAdd = ((part.pos_y + 8) >> 4) + 1;
        wallLength = part.height_1 >> 4;
        incrX = 0;
        incrY = WALL_TILE_SIZE;
        firstSubImg = 4;
    } else {
        return; // Not a valid wall
    }

    let currentX = part.pos_x - shiftX;
    let currentY = part.pos_y - shiftY;

    // Draw first tile
    const firstImage = decodedImages[firstSubImg];
    const tempCanvas = document.createElement('canvas');
    renderImage(firstImage, tempCanvas, palette.colors, palette.transparentIndex);
    ctx.drawImage(tempCanvas, currentX, currentY);

    // Draw middle tiles
    for (let i = 0; i < wallLength - 2; i++) {
        currentX += incrX;
        currentY += incrY;
        const subImgId = firstSubImg + 1 + ((i + itemCenterAdd) & 1);
        const middleImage = decodedImages[subImgId];
        renderImage(middleImage, tempCanvas, palette.colors, palette.transparentIndex);
        ctx.drawImage(tempCanvas, currentX, currentY);
    }

    // Draw last tile
    if (wallLength > 1) {
        currentX += incrX;
        currentY += incrY;
        const lastImage = decodedImages[firstSubImg + 3];
        renderImage(lastImage, tempCanvas, palette.colors, palette.transparentIndex);
        ctx.drawImage(tempCanvas, currentX, currentY);
    }
}

function renderTim2Level({ level, archive, canvas, palette }) {
    const ctx = canvas.getContext('2d');
    for (const part of level.parts) {
        const anmFilename = `PART${part.part_num}.ANM`;
        const anmData = archive.getFileData(anmFilename);
        if (!anmData) {
            console.warn(`Could not find ANM file ${anmFilename} for part ${part.part_num}`);
            continue;
        }

        const anim = decodeAnm(anmData);

        // Determine the correct frame to render
        const frameIndex = anim.header.size_section_a > 0
            ? anim.anm.sectionA[part.appearance]
            : part.appearance;

        const frame = anim.frames[frameIndex];
        if (!frame) {
            console.warn(`Frame index ${frameIndex} not found in ${anmFilename}`);
            continue;
        }

        // Execute drawing commands for the frame
        for (const command of frame.commands) {
            if (command.type === 'DRAW_BMP') {
                const bmpTag = anim.tags.find(t => t.id === command.bmp_file_num);
                if (!bmpTag) continue;

                const bmpData = archive.getFileData(bmpTag.filename);
                if (!bmpData) continue;

                const decodedImages = decodeT12Bmp(bmpData);
                const imageToRender = decodedImages[command.bmp_sub_image_num];

                if (imageToRender) {
                    const tempCanvas = document.createElement('canvas');
                    renderImage(imageToRender, tempCanvas, palette.colors, palette.transparentIndex);
                    // TODO: Handle flip from command.flip
                    const drawX = part.pos_x + frame.meta.relative_pos_x + command.draw_pos_x;
                    const drawY = part.pos_y + frame.meta.relative_pos_y + command.draw_pos_y;
                    ctx.drawImage(tempCanvas, drawX, drawY);
                }
            }
        }
    }

    console.log("Level rendering complete.");
}

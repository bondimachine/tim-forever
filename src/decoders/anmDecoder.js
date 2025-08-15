import { BinaryReader } from '../utils/BinaryReader.js';

function parseAnmChunk(reader) {
    const header = {};
    header.magic_number_1 = reader.readUint16LE();
    header.magic_number_2 = reader.readUint16LE();
    header.size_section_a = reader.readUint16LE();
    header.size_section_b = reader.readUint16LE();
    header.size_section_c = reader.readUint16LE();
    header.size_section_d = reader.readUint16LE();
    header.anm_width = reader.readUint16LE();
    header.anm_height = reader.readUint16LE();

    // Handle extended header for newer format
    if (header.magic_number_2 === 0x03EA) {
        header.unknown_16 = reader.readUint16LE();
        header.unknown_18 = reader.readUint16LE();
        header.unknown_20 = reader.readUint16LE();
    }

    const sectionA = [];
    for (let i = 0; i < header.size_section_a; i++) {
        sectionA.push(reader.readUint16LE());
    }

    const sectionB = [];
    for (let i = 0; i < header.size_section_b; i++) {
        const frameMeta = {};
        frameMeta.relative_pos_x = reader.readInt16LE();
        frameMeta.relative_pos_y = reader.readInt16LE();
        frameMeta.width = reader.readUint16LE();
        frameMeta.height = reader.readUint16LE();
        frameMeta.section_d_offset = reader.readUint16LE();
        if (header.magic_number_2 === 0x03EA) {
            frameMeta.unknown_10 = reader.readUint16LE();
        }
        sectionB.push(frameMeta);
    }

    const sectionC = [];
    for (let i = 0; i < header.size_section_c; i++) {
        sectionC.push({
            first_frame_id: reader.readUint16LE(),
            state_id: reader.readUint16LE(),
        });
    }

    const sectionD = reader.readBytes(header.size_section_d);

    return { header, sectionA, sectionB, sectionC, sectionD };
}

function parseTagChunk(reader) {
    const requiredBmps = [];
    const num_images = reader.readUint16LE();
    for (let i = 0; i < num_images; i++) {
        const image_id = reader.readUint16LE();
        const filename = reader.readNullTerminatedString(); // This needs a variable-length read
        requiredBmps.push({ id: image_id, filename });
    }
    return requiredBmps;
}

export function decodeAnm(arrayBuffer) {
    const reader = new BinaryReader(arrayBuffer);
    const animation = {
        anm: null,
        tags: null,
    };

    while (!reader.isEOF()) {
        const magic = new TextDecoder('ascii').decode(reader.readBytes(4));
        const size = reader.readUint32LE();
        const chunkReader = new BinaryReader(reader.readBytes(size).buffer);

        if (magic === 'ANM:') {
            animation.anm = parseAnmChunk(chunkReader);
        } else if (magic === 'TAG:') {
            animation.tags = parseTagChunk(chunkReader);
        } else {
            // Skip unknown chunks like LAB:
            console.warn(`Skipping unknown ANM chunk: ${magic}`);
        }
    }

    // Process the raw sections into a more usable frame-based command list.
    const frames = processFrames(animation.anm);

    return {
        header: animation.anm.header,
        tags: animation.tags,
        frames: frames,
    };
}

function processFrames(anm_data) {
    if (!anm_data) return [];

    const frames = [];
    const commandReader = new BinaryReader(anm_data.sectionD.buffer);

    for (const frameMeta of anm_data.sectionB) {
        const frame = {
            meta: frameMeta,
            commands: []
        };

        commandReader.seek(frameMeta.section_d_offset);

        while(!commandReader.isEOF()) {
            const commandCode = commandReader.readUint16LE();

            if (commandCode === 0) { // End of frame
                break;
            }
            if (commandCode === 1) { // End of ANM chunk
                break;
            }

            switch(commandCode) {
                case 2: // Draw BMP sub-image
                    frame.commands.push({
                        type: 'DRAW_BMP',
                        bmp_file_num: commandReader.readUint16LE(),
                        bmp_sub_image_num: commandReader.readUint16LE(),
                        draw_pos_x: commandReader.readInt16LE(),
                        draw_pos_y: commandReader.readInt16LE(),
                        flip: commandReader.readUint16LE(),
                    });
                    break;
                case 3: // Draw Rectangle
                    frame.commands.push({
                        type: 'DRAW_RECT',
                        draw_pos_x: commandReader.readInt16LE(),
                        draw_pos_y: commandReader.readInt16LE(),
                        rect_width: commandReader.readUint16LE(),
                        rect_height: commandReader.readUint16LE(),
                        border_color: commandReader.readUint16LE(),
                        fill: commandReader.readUint16LE(),
                    });
                    break;
                case 4: // Draw Line
                    frame.commands.push({
                        type: 'DRAW_LINE',
                        x1: commandReader.readInt16LE(),
                        y1: commandReader.readInt16LE(),
                        x2: commandReader.readInt16LE(),
                        y2: commandReader.readInt16LE(),
                        line_color: commandReader.readUint16LE(),
                    });
                    break;
                case 5: // Play Sound
                    frame.commands.push({
                        type: 'PLAY_SOUND',
                        sound_id: commandReader.readUint16LE(),
                    });
                    break;
                default:
                    throw new Error(`Unknown ANM drawing command: ${commandCode}`);
            }
        }
        frames.push(frame);
    }
    return frames;
}

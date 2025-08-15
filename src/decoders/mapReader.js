import { BinaryReader } from '../utils/BinaryReader.js';

const MAP_SUB_FILE_HEADER_SIZE = 17;
const MAP_RESOURCE_FILENAME_SIZE = 13;
const MAP_SUB_FILENAME_SIZE = 13;

/**
 * Parses a "The Incredible Machine" resource archive.
 * This requires the RESOURCE.MAP file and all associated RESOURCE.00? files.
 *
 * @param {ArrayBuffer} mapBuffer The ArrayBuffer for the RESOURCE.MAP file.
 * @param {Array<ArrayBuffer>} dataBuffers An array of ArrayBuffers for the RESOURCE.001, .002, etc. files.
 * @returns {Object} An object where keys are uppercase filenames and values are { filename, resourceFileIndex, offset, size }.
 */
export function parseResourceArchive(mapBuffer, dataBuffers) {
    const mapReader = new BinaryReader(mapBuffer);
    const dataReaders = dataBuffers.map(b => new BinaryReader(b));
    const fileDirectory = {};

    // --- 1. Read RESOURCE.MAP header ---
    mapReader.skip(4); // Skip head_bytes_allowed check
    const num_resource_files = mapReader.readUint16LE();

    if (num_resource_files !== dataReaders.length) {
        throw new Error(`MAP file expects ${num_resource_files} resource file(s), but ${dataReaders.length} were provided.`);
    }

    // --- 2. Loop through each resource file definition in the map ---
    for (let i = 0; i < num_resource_files; i++) {
        const dataReader = dataReaders[i];
        if (!dataReader) {
            throw new Error(`Missing resource file for index ${i}.`);
        }

        // Read the definition from the .MAP file
        const resource_filename = mapReader.readNullTerminatedString(MAP_RESOURCE_FILENAME_SIZE);
        const num_items = mapReader.readUint16LE();

        // --- 3. For each item, find its metadata in the .00? data file ---
        for (let j = 0; j < num_items; j++) {
            const hash = mapReader.readUint32LE();
            const offset = mapReader.readUint32LE();

            // Seek in the corresponding data file to find the sub-file header
            dataReader.seek(offset);

            const sub_filename = dataReader.readNullTerminatedString(MAP_SUB_FILENAME_SIZE);
            const sub_filesize = dataReader.readUint32LE();

            const data_start_offset = offset + MAP_SUB_FILE_HEADER_SIZE;

            // Store the entry in our directory
            fileDirectory[sub_filename.toUpperCase()] = {
                filename: sub_filename,
                resourceFileIndex: i,
                offset: data_start_offset,
                size: sub_filesize,
                hash: hash // Store for completeness
            };
        }
    }

    return fileDirectory;
}

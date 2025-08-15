import { parseResourceArchive } from '../decoders/mapReader.js';

/**
 * Manages the game's resource archive files, loaded from a single ZIP file.
 */
export class ResourceArchive {
    /**
     * @param {File} zipFile The ZIP file selected by the user.
     */
    constructor(zipFile) {
        if (!zipFile) {
            throw new Error("A ZIP file must be provided.");
        }
        this.zipFile = zipFile;
        this.directory = null;
        this.dataBuffers = [];
    }

    /**
     * Reads and parses the resource archive from the ZIP file.
     * Must be called before any other methods.
     * @returns {Promise<Array<string>>} A promise that resolves with a sorted list of filenames in the archive.
     */
    async load() {
        // 1. Load the ZIP file using JSZip
        // The global JSZip object is available from the script tag in index.html
        const zip = await JSZip.loadAsync(this.zipFile);

        // 2. Find the RESOURCE.MAP and RESOURCE.00? files within the zip
        let mapFileEntry = null;
        const dataFileEntries = [];

        zip.forEach((relativePath, zipEntry) => {
            const upperCasePath = relativePath.toUpperCase();
            if (upperCasePath.endsWith('RESOURCE.MAP')) {
                mapFileEntry = zipEntry;
            } else if (upperCasePath.includes('RESOURCE.00')) {
                dataFileEntries.push(zipEntry);
            }
        });

        if (!mapFileEntry) {
            throw new Error('RESOURCE.MAP not found in the ZIP file.');
        }

        // Sort data files numerically by name to ensure correct order
        dataFileEntries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        // 3. Extract the ArrayBuffers for these files
        const mapBuffer = await mapFileEntry.async('arraybuffer');
        const dataBuffers = await Promise.all(dataFileEntries.map(entry => entry.async('arraybuffer')));
        this.dataBuffers = dataBuffers;

        // 4. Parse the archive structure using the in-memory buffers
        this.directory = parseResourceArchive(mapBuffer, this.dataBuffers);

        // 5. Return the list of file names
        return Object.keys(this.directory).sort();
    }

    /**
     * Retrieves the raw ArrayBuffer for a specific file from the archive.
     * @param {string} filename The name of the file to retrieve (e.g., "PART50.BMP").
     * @returns {ArrayBuffer | null} The ArrayBuffer for the file, or null if not found.
     */
    getFileData(filename) {
        if (!this.directory) {
            throw new Error('Archive has not been loaded. Call load() first.');
        }

        const fileInfo = this.directory[filename.toUpperCase()];
        if (!fileInfo) {
            console.warn(`File not found in archive: ${filename}`);
            return null;
        }

        const { resourceFileIndex, offset, size } = fileInfo;
        const sourceBuffer = this.dataBuffers[resourceFileIndex];

        if (!sourceBuffer) {
            throw new Error(`Resource file at index ${resourceFileIndex} is not loaded.`);
        }

        return sourceBuffer.slice(offset, offset + size);
    }
}

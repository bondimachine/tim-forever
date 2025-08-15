/**
 * A helper class to read binary data from an ArrayBuffer.
 */
export class BinaryReader {
    /**
     * @param {ArrayBuffer} arrayBuffer The buffer to read from.
     */
    constructor(arrayBuffer) {
        if (!(arrayBuffer instanceof ArrayBuffer)) {
            throw new Error("BinaryReader requires an ArrayBuffer.");
        }
        this.dataview = new DataView(arrayBuffer);
        this.offset = 0;
    }

    /**
     * The total length of the buffer.
     * @returns {number}
     */
    getLength() {
        return this.dataview.buffer.byteLength;
    }

    /**
     * Checks if the reader has reached the end of the buffer.
     * @returns {boolean}
     */
    isEOF() {
        return this.offset >= this.getLength();
    }

    /**
     * Seeks to a specific position in the buffer.
     * @param {number} position The position to seek to.
     */
    seek(position) {
        if (position < 0 || position > this.getLength()) {
            throw new Error("Seek position is out of bounds.");
        }
        this.offset = position;
    }

    /**
     * Skips a number of bytes.
     * @param {number} length The number of bytes to skip.
     */
    skip(length) {
        this.seek(this.offset + length);
    }

    /**
     * Reads a single unsigned 8-bit integer.
     * @returns {number}
     */
    readUint8() {
        const value = this.dataview.getUint8(this.offset);
        this.offset += 1;
        return value;
    }

    /**
     * Reads a single unsigned 16-bit integer (little-endian).
     * @returns {number}
     */
    readUint16LE() {
        const value = this.dataview.getUint16(this.offset, true);
        this.offset += 2;
        return value;
    }

    /**
     * Reads a single signed 16-bit integer (little-endian).
     * @returns {number}
     */
    readInt16LE() {
        const value = this.dataview.getInt16(this.offset, true);
        this.offset += 2;
        return value;
    }

    /**
     * Reads a single unsigned 32-bit integer (little-endian).
     * @returns {number}
     */
    readUint32LE() {
        const value = this.dataview.getUint32(this.offset, true);
        this.offset += 4;
        return value;
    }

    /**
     * Reads a specified number of bytes.
     * @param {number} length The number of bytes to read.
     * @returns {Uint8Array}
     */
    readBytes(length) {
        if (this.offset + length > this.getLength()) {
            throw new Error("Attempt to read past the end of the buffer.");
        }
        const bytes = new Uint8Array(this.dataview.buffer, this.offset, length);
        this.offset += length;
        return bytes;
    }

    /**
     * Reads a null-terminated string from a fixed-size field.
     * Reads until a null byte is found or the field length is exhausted.
     * @param {number} length The total length of the string field.
     * @returns {string}
     */
    readFixedLengthString(length) {
        const bytes = this.readBytes(length);
        const nullIndex = bytes.indexOf(0);
        const relevantBytes = (nullIndex === -1) ? bytes : bytes.subarray(0, nullIndex);
        return new TextDecoder('ascii').decode(relevantBytes);
    }

    /**
     * Reads a null-terminated string of unknown length.
     * Reads bytes until a null byte is encountered.
     * @returns {string}
     */
    readNullTerminatedString() {
        const bytes = [];
        while (!this.isEOF()) {
            const byte = this.readUint8();
            if (byte === 0) {
                break;
            }
            bytes.push(byte);
        }
        return new TextDecoder('ascii').decode(new Uint8Array(bytes));
    }
}

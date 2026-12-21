import '@testing-library/jest-dom/vitest';
import {webcrypto} from 'node:crypto';

if (!global.crypto || typeof global.crypto.getRandomValues !== 'function') {
    global.crypto = webcrypto;
}

Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};

URL.createObjectURL = undefined;
URL.revokeObjectURL = undefined;

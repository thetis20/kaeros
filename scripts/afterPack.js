const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const {pipeline} = require('stream/promises');

const ARCH_NAMES = {1: 'x64', 3: 'arm64'};

exports.default = async function afterPack(context) {
    if (context.electronPlatformName !== 'darwin') {
        return;
    }
    const arch = ARCH_NAMES[context.arch];
    if (!arch || arch === os.arch()) {
        return;
    }

    const pkg = require('ffmpeg-static/package.json');
    const release = process.env[pkg['ffmpeg-static']['binary-release-tag-env-var']] || pkg['ffmpeg-static']['binary-release-tag'];
    const url = `https://github.com/eugeneware/ffmpeg-static/releases/download/${release}/ffmpeg-darwin-${arch}.gz`;
    const target = path.join(
        context.appOutDir,
        `${context.packager.appInfo.productFilename}.app`,
        'Contents', 'Resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg'
    );

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`ffmpeg ${arch} download failed (${response.status}): ${url}`);
    }
    await pipeline(response.body, zlib.createGunzip(), fs.createWriteStream(target));
    fs.chmodSync(target, 0o755);
};

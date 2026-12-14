import {toFileUrl} from '../../lib/mediaUrl';

export const DEFAULT_IMAGE_BACKGROUND = 'image/image-background.png';
export const DEFAULT_DUBBING_BACKGROUND = 'image/dubbing-background.png';

export function imageBackgroundUrl(theme) {
    return theme?.imageBackground ? toFileUrl(theme.imageBackground) : DEFAULT_IMAGE_BACKGROUND;
}

export function dubbingBackgroundUrl(theme) {
    return theme?.dubbingBackground ? toFileUrl(theme.dubbingBackground) : DEFAULT_DUBBING_BACKGROUND;
}

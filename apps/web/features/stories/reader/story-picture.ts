const CLOUDINARY_UPLOAD = "/image/upload/";
const CAN_MOVE = /\.(webp|gif)$/i;

/** Whether a picture may be animated. The image optimiser passes those through untouched, so it is skipped for them. */
export function canMove(url: string): boolean {
  return url.includes(CLOUDINARY_UPLOAD) && CAN_MOVE.test(url);
}

/** The first frame of a moving picture, for a reader who asked for less motion. Any other picture is returned as it is. */
export function toStillPicture(url: string): string {
  return canMove(url)
    ? url.replace(CLOUDINARY_UPLOAD, `${CLOUDINARY_UPLOAD}pg_1/`)
    : url;
}

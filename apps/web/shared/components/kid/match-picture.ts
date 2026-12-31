/**
 * Match cards that show pictures. A picture may be a row of ten things to count, about three times as wide as tall, so
 * on an upright phone the cards take the width the board has, and more height where four still fit without scrolling.
 */
export const PICTURE_CARD = "portrait:max-md:[@media(min-height:50rem)]:h-28";

export const PICTURE_BOARD = "portrait:max-md:gap-4";

/** Holds the picture and its label. It fills the card, so the picture can take what the label leaves. */
export const PICTURE_STACK = "size-full";

export const PICTURE =
  "min-h-0 w-full flex-1 object-contain roomy:size-14 roomy:w-auto roomy:flex-none";

/** An emoji standing in for a picture on the same board. */
export const PICTURE_EMOJI = "portrait:max-md:text-5xl";

/** The widest a picture is drawn, for the size `next/image` asks for. */
export const PICTURE_PX = 160;

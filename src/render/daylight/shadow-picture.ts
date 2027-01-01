import { DepthTexture, LessEqualCompare, LinearFilter, RedFormat, UnsignedIntType, WebGLRenderTarget } from 'three';

/**
 * What the near light draws its shadows into. The library would make the same by itself, but next to the depth it keeps
 * a color picture with four channels: 16 MB that nobody reads, and that the phone writes again for every frame. One
 * channel is the smallest color picture there is. The depth is what counts, and it stays as the library makes it.
 */
export const shadowPicture = (side: number): WebGLRenderTarget => {
  const picture = new WebGLRenderTarget(side, side, { format: RedFormat });
  const depth = new DepthTexture(side, side, UnsignedIntType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  picture.depthTexture = depth;
  return picture;
};

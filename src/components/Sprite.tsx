import React, { useLayoutEffect, useRef } from 'react';
import { portraitCrop } from '../engine/draw';
import { PixBuf } from '../engine/pixbuf';
import { bake, HERO_SPRITES, heroSpriteOpts, SpriteOpts } from '../engine/pixelSprites';
import { AdvancedId, HeroClassId } from '../types/game';

interface Props {
  sprite: PixBuf;
  scale?: number;
  opts?: SpriteOpts;
  crop?: [number, number, number];
  className?: string;
}

export const Sprite: React.FC<Props> = ({ sprite, scale = 3, opts, crop, className }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = crop ? crop[2] : sprite.w + 2;
  const h = crop ? crop[2] : sprite.h + 2;
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bake(sprite, opts).canvas, crop ? -crop[0] : 0, crop ? -crop[1] : 0);
  });
  return <canvas ref={ref} width={w} height={h} className={`sprite ${className ?? ''}`} style={{ width: w * scale, height: h * scale }} />;
};

export const HeroSprite: React.FC<{ classId: HeroClassId; level?: number; adv?: AdvancedId; scale?: number; head?: boolean }> = ({
  classId,
  level = 1,
  adv,
  scale = 3,
  head,
}) => (
  <Sprite
    sprite={HERO_SPRITES[classId]}
    scale={scale}
    opts={heroSpriteOpts(classId, level, adv)}
    crop={head ? portraitCrop(classId) : undefined}
  />
);

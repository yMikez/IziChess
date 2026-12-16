/**
 * As artes dos personagens no build: cada mestra de src/assets/personagens
 * (webp de até 720 px, recortada por scripts/recortar-personagens.ts) vira
 * duas versões, @360 (coach, tabuleiro) e @160 (avatares, listas), servidas
 * em /personagens/<grupo>/<nome>@<tamanho>.webp. O tamanho é o lado maior.
 *
 * As versões ficam em cache em .wxt/personagens e só são refeitas quando a
 * mestra muda. Usado pelo hook build:publicAssets do wxt.config.ts.
 */
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

export const CHARACTER_SIZES = [160, 360] as const;
const GROUPS = ['pocoto', 'elenco', 'pecas', 'logo'] as const;

interface PublicFile {
  absoluteSrc: string;
  relativeDest: string;
}

export async function prepareCharacters(root: string): Promise<PublicFile[]> {
  const sourceRoot = resolve(root, 'src/assets/personagens');
  const cacheRoot = resolve(root, '.wxt/personagens');
  const files: PublicFile[] = [];

  for (const group of GROUPS) {
    const dir = join(sourceRoot, group);
    if (!existsSync(dir)) continue;
    mkdirSync(join(cacheRoot, group), { recursive: true });
    for (const name of readdirSync(dir).filter((file) => file.endsWith('.webp'))) {
      const source = join(dir, name);
      const changed = statSync(source).mtimeMs;
      for (const size of CHARACTER_SIZES) {
        const fileName = name.replace(/\.webp$/, `@${size}.webp`);
        const target = join(cacheRoot, group, fileName);
        if (!existsSync(target) || statSync(target).mtimeMs < changed) {
          await sharp(source)
            .resize(size, size, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 86, alphaQuality: 100, effort: 5 })
            .toFile(target);
        }
        files.push({ absoluteSrc: target, relativeDest: `personagens/${group}/${fileName}` });
      }
    }
  }
  return files;
}

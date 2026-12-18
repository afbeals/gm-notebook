import type { Scene, SceneImage } from './model';

export function getSceneImages(scene: Scene): SceneImage[] {
  if (scene.images) return scene.images;
  return scene.assetId ? [{ assetId: scene.assetId, role: 'Other' }] : [];
}

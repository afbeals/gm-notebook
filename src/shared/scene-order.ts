import type { Scene, SceneChoice } from './model';

export function getFirstScene(scenes: Scene[]): Scene | undefined {
  return scenes.find(scene => !scene.optional) ?? scenes[0];
}

export function getNeighborScene(
  scenes: Scene[],
  index: number,
  direction: -1 | 1,
  revealed?: Record<string, number>,
): Scene | undefined {
  for (let position = index + direction; position >= 0 && position < scenes.length; position += direction) {
    const scene = scenes[position];
    if (!scene.optional || (direction === -1 && revealed && Object.hasOwn(revealed, scene.id))) return scene;
  }
}

export function getOptionalRouteChoices(
  scenes: Scene[],
  index: number,
  recordedChoices: string[] = [],
): SceneChoice[] {
  let entry = index;
  while (scenes[entry]?.optional) entry -= 1;
  if (entry < 0) return [];

  const routeIds = new Set<string>();
  for (let position = entry + 1; scenes[position]?.optional; position += 1) {
    routeIds.add(scenes[position].id);
  }
  const choices = scenes[entry]?.choices ?? [];
  if (entry !== index && !choices.some(choice => choice.targetSceneId === scenes[index].id)) return [];
  return choices.filter(choice =>
    choice.targetSceneId && routeIds.has(choice.targetSceneId)
    && (!choice.requiresChoiceId || recordedChoices.includes(choice.requiresChoiceId)),
  );
}

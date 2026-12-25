import { onScopeDispose } from 'vue';

const guards = new Set<() => Promise<void> | void>();
export function beforeInstall(save: () => Promise<void> | void) {
  guards.add(save);
  onScopeDispose(() => guards.delete(save));
}
export async function saveBeforeInstall() {
  for (const save of guards) await save();
}

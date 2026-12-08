// Each agent task is a collapsed tab group in the user's window. Only tabs listed here are
// ever closed by task.done. Settings storage, so agent storage.* methods cannot edit it.
import { openWindow } from "./agent-window.js";

export const COLORS = [
  "blue", "cyan", "green", "orange", "pink", "purple", "red", "yellow", "grey",
];
export const DEFAULT_TASK = "agent";
const title = (name) => `✦ ${name}`;
const colorFor = (name) => COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8];
let queue = Promise.resolve();

// Runs changes one at a time so parallel calls cannot create duplicate groups.
function locked(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

// Reads the registry and drops tabs and groups that no longer exist.
export async function readTasks() {
  const { tasks = {} } = await chrome.storage.local.get("tasks");
  const live = new Map((await chrome.tabs.query({})).map((tab) => [tab.id, tab]));
  for (const [name, task] of Object.entries(tasks)) {
    // A tab the user dragged out of the group is theirs from then on.
    task.tabs = task.tabs.filter((id) => live.get(id)?.groupId === task.groupId);
    if (!task.tabs.length) delete tasks[name];
    else task.windowId = live.get(task.tabs[0]).windowId;
  }
  return tasks;
}

const save = (tasks) => chrome.storage.local.set({ tasks });

// All tasks share one window: where tasks already are, else the user's current one.
async function homeWindow(tasks) {
  const used = Object.values(tasks)[0]?.windowId;
  if (used) return used;
  const normal = await chrome.windows.getAll({ windowTypes: ["normal"] });
  const usable = normal.filter((w) => !w.incognito);
  return (usable.find((w) => w.focused) ?? usable[0])?.id;
}

async function addToGroup(tasks, name, tab, color) {
  const task = tasks[name];
  if (task) {
    await chrome.tabs.group({ tabIds: [tab.id], groupId: task.groupId });
    task.tabs.push(tab.id);
    return task;
  }
  const createProperties = { windowId: tab.windowId };
  const groupId = await chrome.tabs.group({ tabIds: [tab.id], createProperties });
  const chosen = color ?? colorFor(name);
  // Collapsing a group that holds the visible tab would switch the user's view.
  const collapsed = !(await chrome.tabs.get(tab.id)).active;
  await chrome.tabGroups.update(groupId, { title: title(name), color: chosen, collapsed });
  return (tasks[name] = { groupId, color: chosen, windowId: tab.windowId, tabs: [tab.id] });
}

export const openTaskTab = ({ task = DEFAULT_TASK, color, url, pinned }) =>
  locked(async () => {
    const tasks = await readTasks();
    const windowId = tasks[task]?.windowId ?? (await homeWindow(tasks));
    const tab = windowId
      ? await chrome.tabs.create({ windowId, url, pinned, active: false })
      : (await openWindow({ url })).tabs[0];
    const { groupId } = await addToGroup(tasks, task, tab, color);
    await save(tasks);
    return { ...(await chrome.tabs.get(tab.id)), task, groupId };
  });

export const changeTasks = (change) =>
  locked(async () => {
    const tasks = await readTasks();
    const result = await change(tasks);
    await save(tasks);
    return result;
  });

export async function latestTaskTab() {
  const ids = Object.values(await readTasks()).flatMap((task) => task.tabs);
  return ids.length ? Math.max(...ids) : null;
}

// Pages opened by a task tab join its group, unless the user is the one looking at it.
export function startTasks() {
  chrome.tabs.onCreated.addListener(({ id, openerTabId, windowId }) => {
    if (openerTabId === undefined) return;
    changeTasks(async (tasks) => {
      const name = Object.keys(tasks).find((n) => tasks[n].tabs.includes(openerTabId));
      if (!name || tasks[name].windowId !== windowId) return;
      if ((await chrome.tabs.get(openerTabId)).active) return;
      await addToGroup(tasks, name, await chrome.tabs.get(id));
    }).catch((error) => console.warn("Could not group new tab", error));
  });
}

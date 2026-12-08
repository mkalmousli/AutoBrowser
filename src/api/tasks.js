// Listing, restyling and finishing task groups.
import { changeTasks, COLORS, readTasks } from "../core/tasks.js";

const find = (tasks, name) => {
  if (!Object.hasOwn(tasks, name)) throw Error(`No such task: ${name}`);
  return tasks[name];
};

export const taskMethods = {
  "task.list": {
    summary: "Agent task groups and their tab ids",
    params: {},
    run: async () =>
      Object.entries(await readTasks()).map(([task, { color, tabs }]) => ({ task, color, tabs })),
  },
  "task.update": {
    summary: `Rename, recolor (${COLORS.join(", ")}), collapse or expand a task group`,
    params: { task: "string", name: "string?", color: "string?", collapsed: "boolean?" },
    run: ({ task, name, color, collapsed }) =>
      changeTasks(async (tasks) => {
        const entry = find(tasks, task);
        if (name && name !== task && Object.hasOwn(tasks, name)) throw Error("Name is in use");
        if (color && !COLORS.includes(color)) throw Error(`Colors: ${COLORS.join(", ")}`);
        if (collapsed) {
          const [active] = await chrome.tabs.query({ active: true, windowId: entry.windowId });
          if (entry.tabs.includes(active?.id)) throw Error("The user is viewing this group");
        }
        const update = { color, collapsed, title: name && `✦ ${name}` };
        const set = Object.entries(update).filter(([, value]) => value !== undefined);
        await chrome.tabGroups.update(entry.groupId, Object.fromEntries(set));
        if (color) entry.color = color;
        if (name && name !== task) {
          tasks[name] = entry;
          delete tasks[task];
        }
        return { task: name ?? task };
      }),
  },
  "task.done": {
    summary: "Close a finished task's tabs and its group",
    params: { task: "string?" },
    run: ({ task = "agent" }) =>
      changeTasks(async (tasks) => {
        const { tabs } = find(tasks, task);
        await chrome.tabs.remove(tabs);
        delete tasks[task];
        return { task, closed: tabs.length };
      }),
  },
};

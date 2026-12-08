// Moving, grouping and batching tabs.
import { MAX_BATCH } from "../core/config.js";
import { isRestricted, isTabAllowed } from "../core/policy.js";
import { assertTabsAllowed, idList } from "../core/tabs.js";

const BATCHABLE = [
  "tabs.update", "tabs.reload", "tabs.close", "tabs.activate", "tabs.move", "tabs.discard",
];

const group = {
  params: {
    tabId: "int?", tabIds: "int[]?", windowId: "int?",
    title: "string?", color: "string?", collapsed: "boolean?",
  },
  run: async (params) => {
    const { windowId, title = "Agent group", color = "blue" } = params;
    const createProperties = windowId == null ? undefined : { windowId };
    const groupId = await chrome.tabs.group({ tabIds: idList(params), createProperties });
    // Collapsed by default, unless that would hide the tab the user is viewing.
    const viewed = (await chrome.tabs.query({ groupId, active: true })).length > 0;
    const collapsed = (params.collapsed ?? true) && !viewed;
    return chrome.tabGroups.update(groupId, { title, color, collapsed });
  },
};

export const organize = {
  "tabs.move": {
    summary: "Move tabs within or between windows (index -1 is the end)",
    params: { tabId: "int?", tabIds: "int[]?", windowId: "int?", index: "int?" },
    run: ({ windowId, index = -1, ...rest }) =>
      chrome.tabs.move(idList(rest), { windowId, index }),
  },
  "tabs.group": { summary: "Group tabs", ...group },
  "groups.create": { summary: "Alias of tabs.group", ...group },
  "tabs.ungroup": {
    summary: "Remove tabs from their groups",
    params: { tabId: "int?", tabIds: "int[]?" },
    run: async (params) => {
      const ungrouped = idList(params);
      await chrome.tabs.ungroup(ungrouped);
      return { ungrouped };
    },
  },
  "groups.list": {
    summary: "List tab groups",
    params: { query: "object?" },
    run: async ({ query = {} }, { config }) => {
      const groups = await chrome.tabGroups.query(query);
      if (!isRestricted(config)) return groups;
      const tabs = await chrome.tabs.query({});
      return groups.filter((g) =>
        tabs.filter((t) => t.groupId === g.id).every((t) => isTabAllowed(t, config)),
      );
    },
  },
  "groups.update": {
    summary: "Rename, recolor or collapse a group",
    params: { groupId: "int", update: "object" },
    run: async ({ groupId, update }, { config }) => {
      await assertTabsAllowed({ groupId }, config);
      if (update.collapsed && (await chrome.tabs.query({ groupId, active: true })).length) {
        throw Error("The user is viewing this group");
      }
      return chrome.tabGroups.update(groupId, update);
    },
  },
  "tabs.batch": {
    summary: `Run up to ${MAX_BATCH} actions in order: [{ method, params }]`,
    params: { actions: "array" },
    run: async ({ actions }, { call }) => {
      if (actions.length > MAX_BATCH) throw Error(`At most ${MAX_BATCH} actions per batch`);
      const bad = actions.find((a) => !BATCHABLE.includes(a?.method));
      if (bad) throw Error(`Unsupported batch method: ${bad?.method}`);
      const results = [];
      for (const { method, params } of actions) results.push(await call(method, params));
      return results;
    },
  },
};
